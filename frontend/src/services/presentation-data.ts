import type { Company, Page } from '../types';
import type { NormMetadata } from '../pages/Biblioteca';
import type { Evidence, FiscalStatus, Task } from '../pages/fiscal-data';
import { ApiError } from './api';

const createdAt = '2026-11-10T14:00:00Z';
const company: Company = {
  id: 'empresa-apresentacao',
  cnpj: '00000000000000',
  cnae: '6201501',
  size: 'ME',
  regime: 'Simples Nacional',
  state: 'DF',
  municipality: 'Brasília',
  created_at: createdAt,
  provenance: {},
};
const evidence: Evidence = {
  id: 'guia-exemplo',
  kind: 'guide',
  scope: 'obligations',
  period: '2026-10',
  valid_until: null,
  origin: 'declared',
  created_at: createdAt,
};
const status: FiscalStatus = {
  registration: { evidence_state: 'absent', verification: 'not_verified', latest_evidence: null },
  federal_certificate: { evidence_state: 'absent', verification: 'not_verified', latest_evidence: null },
  obligations: { evidence_state: 'declared', verification: 'not_verified', latest_evidence: evidence },
};
const task: Task = {
  id: 'conferir-guia',
  title: 'Conferir a guia da competência',
  period: '2026-10',
  due_date: '2026-11-20',
  completed: false,
  completed_at: null,
  source_message_id: null,
  source_step_index: null,
  created_at: createdAt,
};
const tasks: Task[] = [
  task,
  { ...task, id: 'organizar-documentos', title: 'Organizar documentos do mês', completed: true, completed_at: createdAt },
];
const norm: NormMetadata = {
  document_id: 'guia-ilustrativo',
  version_id: 'v1',
  title: 'Guia ilustrativo do Simples Nacional',
  version_label: 'Exemplo para apresentação',
  norm_type: 'Guia demonstrativo',
  authority: 'Sócio Digital',
  jurisdiction: 'Federal',
  subjects: ['Simples Nacional', 'Tributos e guias'],
  effective_from: null,
  effective_to: null,
  official_url: '',
};
const conversation = {
  id: 'exemplo-guia',
  company_id: company.id,
  title: 'Como organizar os documentos do mês?',
};
const message = {
  conversation_id: conversation.id,
  operation_id: null,
  status: 'completed',
  citations: [],
  next_steps: [],
  context: { company, regime: company.regime, period: task.period, fiscal_status: status },
};
const messages = [
  { ...message, id: 'pergunta-exemplo', role: 'user', text: conversation.title },
  {
    ...message, id: 'resposta-exemplo', role: 'assistant',
    text: 'Neste exemplo, a guia já foi registrada no painel. Confira a competência e reúna os documentos do mês antes de marcar a tarefa como concluída.',
    next_steps: ['Conferir a guia da competência', 'Organizar documentos do mês'],
    citations: [{
      ...norm,
      anchor_id: 'documentos',
      text: 'Agrupe a guia e os comprovantes pela competência a que se referem.',
      citation_index: 1,
    }],
  },
];

function page<T>(items: T[]): Page<T> {
  return { items, next_cursor: null };
}

export function readPresentation(path: string, options: RequestInit): unknown {
  options.signal?.throwIfAborted();
  const { pathname, searchParams } = new URL(path, window.location.origin);
  const method = (options.method || 'GET').toUpperCase();
  if (pathname === '/auth/logout' && method === 'POST') return;
  if (method !== 'GET') {
    throw new ApiError(405, 'Esta ação está indisponível no modo de apresentação.');
  }

  const base = '/empresas/' + company.id;
  switch (pathname) {
    case '/empresas': return page([company]);
    case base + '/situacao-fiscal': return status;
    case base + '/evidencias': return page([evidence]);
    case base + '/tarefas': {
      const completed = searchParams.get('completed');
      return page(tasks.filter((item) => completed === null || String(item.completed) === completed));
    }
    case '/tarefas/conferir-guia/historico': return page([]);
    case '/tarefas/organizar-documentos/historico':
      return page([{ id: 'conclusao-exemplo', completed: true, created_at: createdAt }]);
    case base + '/conversas': return page([conversation]);
    case '/conversas/exemplo-guia/mensagens': return page(messages);
    case '/normas': {
      const fields = {
        q: [norm.title, ...norm.subjects].join(' '),
        subject: norm.subjects.join(' '),
        norm_type: norm.norm_type,
        authority: norm.authority,
      };
      return page(Object.entries(fields).every(([key, value]) =>
        value.toLocaleLowerCase('pt-BR').includes((searchParams.get(key) || '').toLocaleLowerCase('pt-BR')),
      ) ? [norm] : []);
    }
    case '/citacoes/resolver':
    case '/normas/guia-ilustrativo/versoes/v1': {
      if (pathname === '/citacoes/resolver' &&
          (searchParams.get('document_id') !== norm.document_id ||
           searchParams.get('version_id') !== norm.version_id)) {
        return { state: 'version_unavailable' };
      }
      const anchor = searchParams.get('anchor_id');
      return {
        ...norm,
        state: anchor && anchor !== 'documentos' ? 'anchor_unavailable' : 'exact',
        anchor_id: anchor === 'documentos' ? anchor : null,
        original_url: null,
        json_url: new URL('apresentacao/guia.json', window.location.href).href,
      };
    }
    default: throw new ApiError(404, 'Este item não faz parte dos dados de apresentação.');
  }
}
