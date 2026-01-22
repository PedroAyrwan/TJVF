// --- CONFIGURAÇÃO DO SUPABASE ---
const SUPABASE_URL = 'http://177.153.69.201:8000'; 
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyAgCiAgICAicm9sZSI6ICJhbm9uIiwKICAgICJpc3MiOiAic3VwYWJhc2UtZGVtbyIsCiAgICAiaWF0IjogMTY0MTc2OTIwMCwKICAgICJleHAiOiAxNzk5NTM1NjAwCn0.dc_X5iR_VP_qT0zsiyj_I_OZ2T9FtRU2BBNWN8Bu4GE'; 
const supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

let cacheMembrosFinanceiro = [];

document.addEventListener('DOMContentLoaded', async () => {
    console.log("Sistema Iniciado");
    
    const usuarioId = localStorage.getItem('usuario_id');
    if(usuarioId) await carregarHeaderAdmin(usuarioId);

    await atualizarTudo();
    
    const inputBusca = document.getElementById('busca-membro');
    if(inputBusca) inputBusca.addEventListener('input', filtrarTabela);

    configurarInputArquivo('ent-arquivo', 'ent-file-text');
    configurarInputArquivo('sai-arquivo', 'sai-file-text');
});

// Função central para recarregar a tela toda
async function atualizarTudo() {
    await buscarEConstruirTabela('2025-01-01');
    await atualizarResumoFinanceiro();
}

function configurarInputArquivo(inputId, textId) {
    const input = document.getElementById(inputId);
    if(input) {
        input.addEventListener('change', function() {
            const fileName = this.files[0] ? this.files[0].name : "Clique para selecionar";
            document.getElementById(textId).innerText = fileName;
        });
    }
}

// --- BUSCA VALOR DA CONFIGURAÇÃO ---
async function getValorMensalidadeAtual() {
    try {
        const { data, error } = await supabaseClient
            .from('configuracoes')
            .select('valor_mensalidade')
            .limit(1)
            .single();
        if (error) throw error;
        return data ? data.valor_mensalidade : 0.00;
    } catch (e) { return 0.00; }
}

/* =========================================================================
   PARTE 1: GESTÃO DE MEMBROS
   ========================================================================= */

async function buscarEConstruirTabela(dataRef) {
    const container = document.getElementById('lista-membros-admin');
    try {
        const { data: membros, error: errM } = await supabaseClient.from('membros').select('id, nome, foto, cargo').order('nome');
        if (errM) throw errM;
        
        const { data: pagamentos, error: errP } = await supabaseClient.from('pagamentos').select('*').eq('data_referencia', dataRef);
        if (errP) throw errP;

        let pendentesCount = 0;

        cacheMembrosFinanceiro = membros.map(membro => {
            const pagamentoEncontrado = pagamentos.find(p => p.membro_id === membro.id);
            const status = pagamentoEncontrado ? 'pago' : 'pendente';
            
            if(status === 'pendente') pendentesCount++;

            return {
                id: membro.id,
                nome: membro.nome,
                foto: membro.foto || '../../imagens/icon-padrão.png',
                status: status
            };
        });

        document.getElementById('total-pendentes-qtd').innerText = `${pendentesCount} Membros`;
        renderizarLista(cacheMembrosFinanceiro);

    } catch (erro) { 
        container.innerHTML = '<p style="text-align:center;">Erro de conexão.</p>'; 
    }
}

function renderizarLista(lista) {
    const container = document.getElementById('lista-membros-admin');
    container.innerHTML = ''; 
    if (lista.length === 0) { container.innerHTML = '<p style="text-align:center; opacity:0.6;">Nenhum membro.</p>'; return; }

    lista.forEach(m => {
        let statusHtml = m.status === 'pendente' 
            ? `<span style="color: #fb923c; font-size: 0.8rem;"><i class="fa-regular fa-clock"></i> Pendente</span>`
            : `<span style="color: #4ade80; font-size: 0.8rem;"><i class="fa-solid fa-circle-check"></i> Pago</span>`;

        const div = document.createElement('div');
        div.className = 'member-item';
        div.onclick = () => abrirDetalhesMembro(m.id);
        
        div.innerHTML = `
            <div class="member-info">
                <img src="${m.foto}" class="member-avatar">
                <div class="member-details">
                    <span class="member-name">${m.nome}</span>
                    <span class="member-status" style="font-size: 0.75rem; opacity: 0.6;">Toque para gerenciar</span>
                </div>
            </div>
            <div style="font-weight: bold;">${statusHtml}</div>
        `;
        container.appendChild(div);
    });
}

// --- DETALHES DO MEMBRO ---
window.abrirDetalhesMembro = async function(idMembro) {
    const membro = cacheMembrosFinanceiro.find(m => m.id === idMembro);
    if (!membro) return;

    const modal = document.getElementById('modal-detalhes');
    const areaAcoes = document.getElementById('area-acoes');
    
    document.getElementById('det-nome').innerText = membro.nome;
    document.getElementById('det-foto').src = membro.foto;
    
    const valorAtual = await getValorMensalidadeAtual();
    document.getElementById('det-valor').innerText = valorAtual.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

    if (membro.status === 'pago') {
        document.getElementById('det-status').innerText = "Pagamento Confirmado";
        document.getElementById('det-status').style.color = "#4ade80";
        areaAcoes.innerHTML = `
            <button onclick="estornarPagamento(${membro.id}, '${membro.nome}')" class="btn-save-modal" style="background: transparent; border: 1px solid #f87171; color: #f87171;">
                <i class="fa-solid fa-rotate-left"></i> Desfazer Pagamento
            </button>
        `;
    } else {
        document.getElementById('det-status').innerText = "Pagamento Pendente";
        document.getElementById('det-status').style.color = "#fb923c";
        areaAcoes.innerHTML = `
            <button onclick="confirmarRecebimentoModal(${membro.id})" class="btn-save-modal">
                <i class="fa-solid fa-check"></i> Confirmar Recebimento
            </button>
        `;
    }
    modal.style.display = 'flex';
};

window.fecharModalDetalhes = function() {
    document.getElementById('modal-detalhes').style.display = 'none';
};

window.confirmarRecebimentoModal = async function(idMembro) {
    try {
        const valorMensalidade = await getValorMensalidadeAtual();
        const { error } = await supabaseClient.from('pagamentos').insert({
            membro_id: idMembro, data_referencia: '2025-01-01', valor: valorMensalidade, status: 'pago'
        });
        if (error) throw error;
        alert(`Pagamento confirmado!`);
        fecharModalDetalhes();
        await atualizarTudo(); 
    } catch (e) { alert("Erro: " + e.message); }
};

window.estornarPagamento = async function(idMembro, nome) {
    if (!confirm(`Deseja cancelar o pagamento de ${nome}?`)) return;
    try {
        const { error } = await supabaseClient.from('pagamentos').delete().eq('membro_id', idMembro).eq('data_referencia', '2025-01-01');
        if (error) throw error;
        alert("Pagamento cancelado.");
        fecharModalDetalhes();
        await atualizarTudo(); 
    } catch (e) { alert("Erro: " + e.message); }
};

function filtrarTabela(e) {
    const termo = e.target.value.toLowerCase();
    renderizarLista(cacheMembrosFinanceiro.filter(m => m.nome.toLowerCase().includes(termo)));
}

/* =========================================================================
   PARTE 2: SALDO FINANCEIRO
   ========================================================================= */
async function atualizarResumoFinanceiro() {
    try {
        const { data: pags } = await supabaseClient.from('pagamentos').select('valor').eq('status', 'pago');
        const totalMensalidades = pags ? pags.reduce((acc, item) => acc + item.valor, 0) : 0;

        const { data: trans } = await supabaseClient.from('transacoes').select('valor, tipo');
        let totalEntradas = 0, totalSaidas = 0;
        if (trans) trans.forEach(t => { t.tipo === 'entrada' ? totalEntradas += t.valor : totalSaidas += t.valor; });

        const saldoFinal = totalMensalidades + totalEntradas - totalSaidas;
        const elSaldo = document.getElementById('total-caixa-valor');
        if (elSaldo) {
            elSaldo.innerText = saldoFinal.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
            elSaldo.style.color = saldoFinal >= 0 ? '#4ade80' : '#f87171';
        }
    } catch (e) { console.error(e); }
}

async function carregarHeaderAdmin(id) {
    try {
        const { data } = await supabaseClient.from('membros').select('nome, foto').eq('id', id).single();
        if (data) {
            document.getElementById('admin-name').innerText = data.nome.split(' ')[0];
            document.getElementById('admin-avatar').src = data.foto || '../../imagens/icon-padrão.png';
        }
    } catch(e){}
}

/* =========================================================================
   PARTE 3: LANÇAMENTOS (NOVO: NOME E CATEGORIA)
   ========================================================================= */

window.abrirModalEntrada = function() {
    document.getElementById('modal-entrada').style.display = 'flex';
    document.getElementById('ent-data').value = new Date().toISOString().split('T')[0];
};

window.abrirModalSaida = function() {
    document.getElementById('modal-saida').style.display = 'flex';
    document.getElementById('sai-data').value = new Date().toISOString().split('T')[0];
};

window.fecharModalEntrada = function() { document.getElementById('modal-entrada').style.display = 'none'; };
window.fecharModalSaida = function() { document.getElementById('modal-saida').style.display = 'none'; };

window.salvarEntrada = async function() { 
    await salvarTransacao('entrada', 'ent-desc', 'ent-nome', 'ent-categoria', 'ent-valor', 'ent-data', 'ent-arquivo', 'btn-salvar-entrada'); 
};

window.salvarSaida = async function() { 
    await salvarTransacao('saida', 'sai-desc', 'sai-nome', 'sai-categoria', 'sai-valor', 'sai-data', 'sai-arquivo', 'btn-salvar-saida'); 
};

async function salvarTransacao(tipo, idDesc, idNome, idCat, idValor, idData, idArq, idBtn) {
    const desc = document.getElementById(idDesc).value;
    const nome = document.getElementById(idNome).value;
    const categoria = document.getElementById(idCat).value;
    const valor = parseFloat(document.getElementById(idValor).value);
    const data = document.getElementById(idData).value;
    const arquivo = document.getElementById(idArq).files[0];
    const btn = document.getElementById(idBtn);

    if(!desc || isNaN(valor) || !data) { alert("Preencha Descrição, Valor e Data!"); return; }

    try {
        btn.innerHTML = 'Salvando...'; btn.disabled = true;
        let url = null;
        if(arquivo) {
            const nomeArq = `${Date.now()}_comprovante`;
            await supabaseClient.storage.from('comprovantes').upload(nomeArq, arquivo);
            const { data: u } = supabaseClient.storage.from('comprovantes').getPublicUrl(nomeArq);
            url = u.publicUrl;
        }

        // Envia para o Supabase (Verifique se a coluna se chama 'nome' no banco)
        const { error } = await supabaseClient.from('transacoes').insert({ 
            tipo, 
            descricao: desc, 
            nome, 
            categoria, 
            valor, 
            data_transacao: data, 
            comprovante_url: url 
        });

        if (error) throw error;
        alert("Salvo com sucesso!");
        await atualizarTudo();
        tipo === 'entrada' ? fecharModalEntrada() : fecharModalSaida();
    } catch(e) { alert("Erro: " + e.message); }
    finally { 
        btn.innerHTML = 'Confirmar'; btn.disabled = false; 
    }
}

// Configurações
window.abrirModalConfig = async function() {
    document.getElementById('modal-config').style.display = 'flex';
    try {
        const { data } = await supabaseClient.from('configuracoes').select('*').single();
        if (data) {
            document.getElementById('conf-valor').value = data.valor_mensalidade;
            document.getElementById('conf-dia').value = data.dia_vencimento;
            document.getElementById('conf-pix').value = data.chave_pix;
        }
    } catch(e){}
};
window.fecharModalConfig = function() { document.getElementById('modal-config').style.display = 'none'; };
window.salvarConfiguracoes = async function() {
    const v = parseFloat(document.getElementById('conf-valor').value), d = parseInt(document.getElementById('conf-dia').value), p = document.getElementById('conf-pix').value;
    try {
        const { data: c } = await supabaseClient.from('configuracoes').select('id').single();
        await supabaseClient.from('configuracoes').update({ valor_mensalidade: v, dia_vencimento: d, chave_pix: p }).eq('id', c ? c.id : 1);
        alert("Salvo!"); fecharModalConfig();
    } catch(e){ alert(e.message); }
};

window.onclick = function(e) {
    const ids = ['modal-config', 'modal-entrada', 'modal-saida', 'modal-detalhes'];
    ids.forEach(id => { if(e.target == document.getElementById(id)) document.getElementById(id).style.display = 'none'; });
};