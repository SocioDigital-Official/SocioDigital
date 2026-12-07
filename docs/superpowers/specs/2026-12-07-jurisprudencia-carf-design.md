# Jurisprudência do CARF: acórdãos mascarados na base e busca por gatilho (design curto, 07/12/2026)

Continuação das ferramentas do plano (PRs #68 a #70). Branch `feat/jurisprudencia-carf`, empilhada no #70.

## Por quê

As 3 perguntas do CARF do conjunto final (`jur01_carf_mei_cnae`, `jur02_carf_stf_art17v`, `jur03_carf_debitos_simples_federal`) nunca acertam: os acórdãos esperados não estão na `knowledge_base_v2`. Do CARF, a base só tem os quadros de súmulas. Os 7 acórdãos do Simples/MEI estão no `data/recorte-rag-v1/recorte-completo.csv.gz` (frente `documentos-jurisprudencia`, natureza `consulta_acordao_administrativo`) e ficaram fora de propósito: o recorte público exclui as naturezas que nomeiam partes e advogados (`src/rag/recorte_csv.py:52`). Se as 3 acertarem, o Recall@8 leniente do conjunto final sobe até ~0,05.

## Objetivo, não-objetivos, anti-objetivos

- **Objetivo:** os 7 acórdãos entram na base sem nomes, e a pergunta que fala em CARF busca também entre eles.
- **Não-objetivos:** coletar mais acórdãos; campo novo no plano do DeepSeek; ISS-DF e manual da ECF (as outras 4 perguntas do recorte); atualizar o snapshot DVC da v2 ou a base do deploy (fica o comando para isso).
- **Anti-objetivos:** nome de contribuinte, relator, conselheiro ou número de processo na base, nas respostas ou nos traces; mudar perguntas que não falam em CARF; latência maior.

## Abordagens consideradas

1. **Gatilho na pergunta (escolhida pelo Lucas):** CARF, acórdão, jurisprudência ou conselho administrativo na pergunta → busca só entre os acórdãos, com o reforço de 0,2. Determinística, sem prompt novo, sem latência. Cobre `jur01` e `jur02`; `jur03` (não cita o CARF) depende da busca normal.
2. Campo novo no plano: o DeepSeek decide. Pega perguntas sem "CARF", mas muda o prompt `rag/plano-busca`, traz a variação do modelo e não roda em `jur03` (cita o art. 17).
3. Só a base, sem ferramenta: mais barato, sem garantia de chegar ao topo 8 entre 155 mil trechos. Vira a etapa 1 da medição.

## Design

**Acórdãos mascarados (escolha do Lucas: nomes mascarados).** Um script lê os 7 do recorte completo e reescreve cada texto só com campos sem nome:

```
# Acórdão CARF nº 1401-005.107 (Simples Nacional)
Tipo do recurso: recurso voluntário. Data da sessão: 10/12/2020.
Decisão: Acordam os membros do colegiado, por unanimidade de votos, negar provimento ao recurso voluntário.
Ementa: ASSUNTO: NORMAS GERAIS DE DIREITO TRIBUTÁRIO ...
```

- Saem: contribuinte, número do processo, relator, assinaturas, lista de conselheiros e o menu do portal.
- Mesmo `documento_id`, `versao_id`, natureza e frente do recorte completo (o mapa do benchmark casa pelo prefixo do `documento_id`); título sem nome.
- Teste: para cada acórdão, nenhum nome dos campos retirados (contribuinte, relator, conselheiros, signatários), CNPJ, CPF ou sufixo de empresa (LTDA, EIRELI, S/A) aparece no texto novo; a ementa está inteira.
- Saída versionada: `data/recorte-rag-v1/acordaos-carf-mascarados.csv` (mesmas colunas do recorte).
- Carga: `python -m src.rag.csv_para_qdrant --csv <csv> --colecao knowledge_base_v2`, que apaga e regrava por documento (refazer é seguro).

**Gatilho.** `buscar_jurisprudencia(store, vector, pergunta, limite)` em `backend/api/app/rag.py`, usada pela API e pelo script de medição (como `buscar_planejados`):

- liga com `BUSCA_JURISPRUDENCIA` (padrão `false`, como `BUSCA_PLANEJADA`);
- casa a pergunta sem acento e sem caixa com `carf`, `acordao`, `jurisprudencia` ou `conselho administrativo`;
- busca densa filtrada por `natureza = consulta_acordao_administrativo`, até 6 trechos, sem `SCORE_THRESHOLD`;
- os achados entram nos candidatos depois da busca da pergunta e recebem `RERANK_PLANO_BOOST`; sem reranker, passam pelo limiar (mesma regra do plano);
- vale com ou sem norma citada na pergunta (independe do plano).

Calls minhas (corrigir se discordar): 6 trechos (7 acórdãos curtos, ~3 trechos cada); reaproveitar o reforço do plano em vez de um ajuste novo; o gatilho não olha o plano.

## Medição

- Etapa 1, só a base: recuperação no conjunto final (`medir_recuperacao_qdrant.py`), comparada com a do #70. Mostra se a busca normal já acha os acórdãos (`jur03` em especial).
- Etapa 2, com o gatilho: mesma medição, e o experimento completo `deepseek_jurisprudencia` (respostas, citações, recusas lidas, latência; meta mediana ≤7 s).
- Critério: as perguntas `jur*` entram no topo 8 sem perder acerto nas outras; resposta das `jur*` sem nome de parte.
- PR com base em `feat/plano-em-paralelo`; `BUSCA_JURISPRUDENCIA` segue desligada; ligar e levar os acórdãos para a base do deploy é decisão do grupo.
