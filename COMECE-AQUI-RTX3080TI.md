# Sócio Digital: subir na máquina da RTX 3080 Ti

Comandos para PowerShell. Entrega: 09/11/2026, às 8h.
Estes passos ainda não foram testados numa máquina limpa. Se algum falhar, pare e veja a seção "Se der erro".

## 1. Antes de tirar o disco (PC atual)

1. Pedir ao Claude para parar a coleta, a ingestão e o painel, ou esperar a coleta terminar.
2. Ejetar o disco com "Remover hardware com segurança". No exFAT, isso evita corromper arquivos.

## 2. Ao conectar (PC da 3080 Ti)

O disco precisa aparecer como **E:**. Se vier com outra letra, troque em "Gerenciamento de Disco".

Precisa estar instalado: Git, Python 3.11, Docker Desktop (aberto) e Ollama (aberto).

```powershell
python --version
git --version
docker --version
ollama --version
nvidia-smi
```

## 3. Preparar o projeto (só na primeira vez)

```powershell
git config --global --add safe.directory E:/RES-IA-Challenge-2
git config --global --add safe.directory E:/RES-IA-Challenge-2/.worktrees/refino-busca

cd E:\RES-IA-Challenge-2\.worktrees\refino-busca
git status -sb

python -m venv .venv
.venv\Scripts\python -m pip install -r backend/api/requirements.txt -r backend/crawler/requirements.txt
```

`git status -sb` deve mostrar a branch `feat/refino-busca`.

## 4. Modelos e Qdrant

```powershell
ollama pull qwen3:8b
ollama pull qwen3-embedding:0.6b
ollama list

docker compose -f backend/compose.yaml up -d qdrant
Invoke-RestMethod http://localhost:6333/collections
```

## 5. Indexar

Coleção `knowledge_base`: é a que a API usa por padrão.

Primeiro leis e manuais (50 documentos, 6.533 pontos). Serve de teste rápido:

```powershell
$env:PYTHONIOENCODING = "utf-8"
.venv\Scripts\python -m src.rag.csv_para_qdrant --csv E:\RES-IA-Challenge-2\handoff\rtx3080ti\nucleo.csv.gz --dry-run
.venv\Scripts\python -m src.rag.csv_para_qdrant --csv E:\RES-IA-Challenge-2\handoff\rtx3080ti\nucleo.csv.gz --colecao knowledge_base
```

Depois de testar a consulta (passo 6), a legislação (935 documentos, cerca de 90 mil pontos):

```powershell
.venv\Scripts\python -m src.rag.csv_para_qdrant --csv E:\RES-IA-Challenge-2\handoff\rtx3080ti\legislacao.csv.gz --colecao knowledge_base
```

Recorte público inteiro (4.026 documentos), se der tempo. Já inclui os dois anteriores, e regravar é seguro:

```powershell
.venv\Scripts\python -m src.rag.csv_para_qdrant --csv data/recorte-rag-v1/recorte-publico.csv.gz --colecao knowledge_base
```

Acompanhar a contagem em outro terminal:

```powershell
(Invoke-RestMethod http://localhost:6333/collections/knowledge_base).result.points_count
```

## 6. Testar a API

```powershell
docker compose -f backend/compose.yaml up -d --build api
Invoke-RestMethod http://localhost:8000/ready

$corpo = @{ question = "Qual o fato gerador do ICMS na Lei Complementar 87?" } | ConvertTo-Json
Invoke-RestMethod -Uri http://localhost:8000/rag/query -Method Post -ContentType "application/json; charset=utf-8" -Body ([Text.Encoding]::UTF8.GetBytes($corpo)) | ConvertTo-Json -Depth 6
```

Deu certo se a resposta vier com texto e fontes reais (`document_id`, `chunk_id`, `score`).
A primeira chamada demora mais porque carrega o modelo.

## 7. Guardar um snapshot

Faça ao terminar a indexação. Só existe uma máquina com a base.

```powershell
Invoke-RestMethod -Method Post http://localhost:6333/collections/knowledge_base/snapshots
```

## 8. Continuar com o Claude

Abra `E:\RES-IA-Challenge-2\.worktrees\refino-busca` no VS Code e peça:

> Leia docs/retomada-rtx3080ti.md e continue pelas métricas: mapear as fontes esperadas, medir Recall@k e MRR no Qdrant e rodar a avaliação das respostas.

A conversa anterior não vai junto. O guia traz o estado e as regras do projeto.

## 9. Retomar a coleta (opcional)

Não bloqueia a entrega. Se terminou no PC antigo, pule a primeira linha de coleta.

```powershell
.venv\Scripts\python -m backend.crawler.normas_citadas --status
.venv\Scripts\python -m backend.crawler.normas_citadas --rodada 1 --workers 6 --uma-versao --limite 230
.venv\Scripts\python -m backend.crawler.normas_citadas --rodada 2 --workers 6 --uma-versao
```

Rode a partir do checkout principal (`E:\RES-IA-Challenge-2`), usando o Python de `.worktrees\refino-busca\.venv`: é lá que estão os dados da coleta.

## Se der erro

| Erro | O que fazer |
|---|---|
| `dubious ownership` | Repetir o `safe.directory` do passo 3 com o caminho que aparece na mensagem. |
| `not a git repository` no worktree | O disco não está como E:. Corrija a letra. |
| `No module named ...` | `.venv\Scripts\python -m pip install <pacote>` e anote qual faltou. |
| `/ready` responde 503 | Ollama fechado, modelo faltando ou coleção vazia. Conferir os passos 4 e 5. |
| API não alcança o Ollama | Conferir se o Ollama está aberto; a API chama `host.docker.internal:11434`. |
| Docker não sobe | Abrir o Docker Desktop e esperar o motor iniciar. |

## O que não publicar

`exports/` tem o recorte sem filtro, com informação que não pode ir para o repositório público. Fica só no disco.
