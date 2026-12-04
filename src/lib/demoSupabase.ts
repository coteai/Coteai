import {
  getDemoDb,
  saveDemoDb,
  computeDemoIndicadores,
  generateDemoVehicleIntelligence,
  type DemoDatabase,
} from './demoStore';
import { DEMO_ASSOCIATION_ID } from './demoMode';

type TableName = keyof DemoDatabase;

const channelListeners = new Set<(table: string) => void>();

function notifyTableChange(table: string) {
  channelListeners.forEach((cb) => {
    try {
      cb(table);
    } catch {}
  });
}

function hydrateRow(table: string, row: any, db: DemoDatabase): any {
  const cloned = { ...row };
  if (table === 'quotes') {
    const cons = db.consultants.find((c) => c.id === row.consultant_id) || null;
    const cat = db.vehicle_categories.find((c) => c.id === row.categoria_id) || null;
    cloned.consultants = cons ? { id: cons.id, nome: cons.nome } : null;
    cloned.vehicle_categories = cat ? { tipo_veiculo: cat.tipo_veiculo } : { tipo_veiculo: 'carro' };
  } else if (table === 'pricing_table') {
    const plan = db.plans.find((p) => p.id === row.plan_id) || null;
    cloned.plans = plan
      ? { id: plan.id, nome: plan.nome, descricao: plan.descricao, coberturas: plan.coberturas || [] }
      : null;
  } else if (table === 'eventos') {
    const assoc = db.sga_associados.find((a) => a.id === row.associado_id) || null;
    const veic = db.sga_veiculos.find((v) => v.id === row.veiculo_id) || null;
    const etapa = db.evento_etapas_config.find((e) => e.id === row.etapa_atual_id) || null;
    const cons = db.consultants.find((c) => c.id === row.consultor_id) || null;
    cloned.associado = assoc;
    cloned.veiculo = veic;
    cloned.etapa_atual = etapa;
    cloned.consultor = cons ? { id: cons.id, nome: cons.nome } : null;
  }
  return cloned;
}

function createQueryBuilder(table: string) {
  let operation: 'select' | 'insert' | 'update' | 'upsert' | 'delete' = 'select';
  let payloadData: any = null;
  let selectOpts: any = {};
  let returnAfterMutation = false;
  let singleMode: 'none' | 'single' | 'maybeSingle' = 'none';
  const filters: Array<(row: any) => boolean> = [];
  const orders: Array<{ col: string; ascending: boolean }> = [];
  let limitVal: number | null = null;
  let rangeBounds: [number, number] | null = null;

  const builder: any = {
    select(_cols?: string, opts?: any) {
      if (operation === 'select') {
        selectOpts = opts || {};
      } else {
        returnAfterMutation = true;
      }
      return builder;
    },
    insert(rows: any) {
      operation = 'insert';
      payloadData = rows;
      return builder;
    },
    update(patch: any) {
      operation = 'update';
      payloadData = patch;
      return builder;
    },
    upsert(rows: any) {
      operation = 'upsert';
      payloadData = rows;
      return builder;
    },
    delete() {
      operation = 'delete';
      return builder;
    },
    eq(col: string, val: any) {
      filters.push((r) => r[col] === val);
      return builder;
    },
    neq(col: string, val: any) {
      filters.push((r) => r[col] !== val);
      return builder;
    },
    in(col: string, vals: any[]) {
      filters.push((r) => Array.isArray(vals) && vals.includes(r[col]));
      return builder;
    },
    lte(col: string, val: any) {
      filters.push((r) => r[col] != null && r[col] <= val);
      return builder;
    },
    gte(col: string, val: any) {
      filters.push((r) => r[col] != null && r[col] >= val);
      return builder;
    },
    lt(col: string, val: any) {
      filters.push((r) => r[col] != null && r[col] < val);
      return builder;
    },
    gt(col: string, val: any) {
      filters.push((r) => r[col] != null && r[col] > val);
      return builder;
    },
    ilike(col: string, pattern: string) {
      const clean = String(pattern || '').replace(/%/g, '').toLowerCase();
      filters.push((r) => String(r[col] || '').toLowerCase().includes(clean));
      return builder;
    },
    order(col: string, opts?: { ascending?: boolean }) {
      orders.push({ col, ascending: opts?.ascending !== false });
      return builder;
    },
    limit(n: number) {
      limitVal = n;
      return builder;
    },
    range(from: number, to: number) {
      rangeBounds = [from, to];
      return builder;
    },
    single() {
      singleMode = 'single';
      return builder;
    },
    maybeSingle() {
      singleMode = 'maybeSingle';
      return builder;
    },
    then(resolve: any, reject?: any) {
      return execute().then(resolve, reject);
    },
  };

  async function execute(): Promise<{ data: any; error: any; count?: number }> {
    const db = getDemoDb();
    const list: any[] = (db as any)[table] ? [...(db as any)[table]] : [];
    const nowIso = new Date().toISOString();

    try {
      if (operation === 'select') {
        let rows = list.filter((r) => filters.every((fn) => fn(r)));

        if (orders.length > 0) {
          rows.sort((a, b) => {
            for (const o of orders) {
              const av = a[o.col];
              const bv = b[o.col];
              if (av === bv) continue;
              if (av == null) return 1;
              if (bv == null) return -1;
              const cmp = av < bv ? -1 : 1;
              return o.ascending ? cmp : -cmp;
            }
            return 0;
          });
        }

        const totalCount = rows.length;

        if (rangeBounds) {
          rows = rows.slice(rangeBounds[0], rangeBounds[1] + 1);
        } else if (limitVal !== null) {
          rows = rows.slice(0, limitVal);
        }

        const hydrated = rows.map((r) => hydrateRow(table, r, db));

        if (singleMode === 'single') {
          if (hydrated.length === 0) {
            return { data: null, error: { code: 'PGRST116', message: 'Nenhum registro encontrado' }, count: totalCount };
          }
          return { data: hydrated[0], error: null, count: totalCount };
        }
        if (singleMode === 'maybeSingle') {
          return { data: hydrated[0] || null, error: null, count: totalCount };
        }

        return {
          data: hydrated,
          error: null,
          ...(selectOpts?.count === 'exact' ? { count: totalCount } : {}),
        };
      }

      if (operation === 'insert') {
        const items = Array.isArray(payloadData) ? payloadData : [payloadData];
        const created = items.map((item, idx) => ({
          id: item.id || `demo-${table}-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
          created_at: item.created_at || nowIso,
          ...item,
        }));

        // Regra de negócio do módulo de orçamentos: apenas 1 orçamento aprovado por evento
        if (table === 'evento_orcamentos') {
          created.forEach((orc) => {
            if (orc.aprovado && orc.evento_id) {
              list.forEach((existing) => {
                if (existing.evento_id === orc.evento_id) existing.aprovado = false;
              });
              const ev = db.eventos.find((e) => e.id === orc.evento_id);
              if (ev) ev.valor_total_aprovado = Number(orc.valor_total) || 0;
            }
          });
        }

        (db as any)[table] = [...created, ...list];
        saveDemoDb(db);
        notifyTableChange(table);

        const hydrated = created.map((r) => hydrateRow(table, r, db));
        if (!returnAfterMutation && singleMode === 'none') {
          return { data: hydrated, error: null };
        }
        if (singleMode === 'single' || singleMode === 'maybeSingle') {
          return { data: hydrated[0] || null, error: null };
        }
        return { data: hydrated, error: null };
      }

      if (operation === 'update') {
        const updatedRows: any[] = [];
        const nextList = list.map((row) => {
          if (filters.every((fn) => fn(row))) {
            const next = { ...row, ...payloadData };
            updatedRows.push(next);
            return next;
          }
          return row;
        });

        if (table === 'evento_orcamentos' && payloadData?.aprovado === true) {
          updatedRows.forEach((orc) => {
            nextList.forEach((other) => {
              if (other.evento_id === orc.evento_id && other.id !== orc.id) {
                other.aprovado = false;
              }
            });
            const ev = db.eventos.find((e) => e.id === orc.evento_id);
            if (ev) ev.valor_total_aprovado = Number(orc.valor_total) || 0;
          });
        }

        (db as any)[table] = nextList;
        saveDemoDb(db);
        notifyTableChange(table);

        const hydrated = updatedRows.map((r) => hydrateRow(table, r, db));
        if (singleMode === 'single' || singleMode === 'maybeSingle') {
          return { data: hydrated[0] || null, error: null };
        }
        return { data: hydrated, error: null };
      }

      if (operation === 'upsert') {
        const items = Array.isArray(payloadData) ? payloadData : [payloadData];
        const nextList = [...list];
        const upserted: any[] = [];

        items.forEach((item, idx) => {
          const existingIdx = nextList.findIndex(
            (r) => (item.id && r.id === item.id) || (table === 'indicadores_parametros' && item.associacao_id && r.associacao_id === item.associacao_id)
          );
          if (existingIdx >= 0) {
            nextList[existingIdx] = { ...nextList[existingIdx], ...item };
            upserted.push(nextList[existingIdx]);
          } else {
            const created = {
              id: item.id || `demo-${table}-${Date.now()}-${idx}`,
              ...item,
            };
            nextList.push(created);
            upserted.push(created);
          }
        });

        (db as any)[table] = nextList;
        saveDemoDb(db);
        notifyTableChange(table);

        if (singleMode === 'single' || singleMode === 'maybeSingle') {
          return { data: upserted[0] || null, error: null };
        }
        return { data: upserted, error: null };
      }

      if (operation === 'delete') {
        const remaining = list.filter((row) => !filters.every((fn) => fn(row)));
        (db as any)[table] = remaining;
        saveDemoDb(db);
        notifyTableChange(table);
        return { data: [], error: null };
      }

      return { data: [], error: null };
    } catch (err: any) {
      return { data: null, error: { message: err?.message || 'Erro no espelho demo' } };
    }
  }

  return builder;
}

export const demoSupabase: any = {
  from(table: TableName | string) {
    return createQueryBuilder(table);
  },

  async rpc(fnName: string, args: Record<string, any> = {}) {
    const db = getDemoDb();

    if (fnName === 'fn_indicadores_resumo') {
      return { data: computeDemoIndicadores(db), error: null };
    }

    if (fnName === 'get_evento_publico') {
      const token = args?.p_token;
      const ev = db.eventos.find((e) => e.token_acompanhamento === token) || db.eventos[0];
      if (!ev) {
        return { data: null, error: { message: 'Evento não encontrado' } };
      }
      const veic = db.sga_veiculos.find((v) => v.id === ev.veiculo_id) || {};
      const etapa = db.evento_etapas_config.find((st) => st.id === ev.etapa_atual_id) || db.evento_etapas_config[0];
      const historico = db.evento_historico
        .filter((h) => h.evento_id === ev.id)
        .map((h) => ({
          ...h,
          etapa: db.evento_etapas_config.find((st) => st.id === h.etapa_id) || undefined,
        }));
      const assoc = db.associations[0] || { nome: 'Cote AI Proteção Veicular', whatsapp_suporte: '(31) 99999-0000' };

      return {
        data: {
          protocolo: ev.protocolo,
          tipo: ev.tipo,
          status: ev.status,
          data_ocorrencia: ev.data_ocorrencia,
          data_abertura: ev.data_abertura,
          veiculo: {
            marca: veic.marca || '',
            modelo: veic.modelo || 'Veículo',
            ano: veic.ano || 2024,
            placa_mascarada: veic.placa ? `${String(veic.placa).slice(0, 3)}****` : 'DEMO***',
          },
          etapa_atual: etapa,
          todas_etapas: db.evento_etapas_config,
          historico,
          associacao: {
            nome: assoc.nome || 'Cote AI Proteção Veicular',
            cor_primaria: '#3B82F6',
            whatsapp: assoc.whatsapp_suporte || '(31) 99999-0000',
          },
        },
        error: null,
      };
    }

    return { data: null, error: null };
  },

  functions: {
    async invoke(fnName: string, opts?: { body?: any }) {
      const body = opts?.body || {};
      if (fnName === 'vehicle-intelligence') {
        const result = generateDemoVehicleIntelligence({
          marca: body.marca || 'Veículo',
          modelo: body.modelo || 'Modelo',
          ano: body.ano || 2024,
          fipe: body.fipe || 95000,
        });
        return { data: result, error: null };
      }
      if (fnName === 'cote-ai-assistant') {
        // Retorna null para acionar o motor factual local sobre os dados do espelho demo
        return { data: null, error: { message: 'Demo local engine' } };
      }
      return { data: null, error: null };
    },
  },

  channel(_name: string) {
    let cbRef: (() => void) | null = null;
    const ch: any = {
      on(_type: string, filterOpts: any, callback: () => void) {
        const listener = (changedTable: string) => {
          if (!filterOpts?.table || filterOpts.table === changedTable) {
            callback();
          }
        };
        cbRef = () => channelListeners.delete(listener);
        channelListeners.add(listener);
        return ch;
      },
      subscribe() {
        return ch;
      },
      _cleanup() {
        if (cbRef) cbRef();
      },
    };
    return ch;
  },

  removeChannel(ch: any) {
    if (ch && typeof ch._cleanup === 'function') {
      ch._cleanup();
    }
  },

  storage: {
    from(_bucket: string) {
      return {
        async upload(path: string, _file: any) {
          return { data: { path }, error: null };
        },
        getPublicUrl(path: string) {
          return { data: { publicUrl: `#demo-file-${path}` } };
        },
        async createSignedUrl(path: string) {
          return { data: { signedUrl: `#demo-file-${path}` }, error: null };
        },
      };
    },
  },
};

export function getDemoAssociationId() {
  return DEMO_ASSOCIATION_ID;
}
