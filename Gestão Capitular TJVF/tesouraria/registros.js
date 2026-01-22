// --- CONFIGURAÇÃO DO SUPABASE ---
const SUPABASE_URL = 'http://177.153.69.201:8000'; 
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyAgCiAgICAicm9sZSI6ICJhbm9uIiwKICAgICJpc3MiOiAic3VwYWJhc2UtZGVtbyIsCiAgICAiaWF0IjogMTY0MTc2OTIwMCwKICAgICJleHAiOiAxNzk5NTM1NjAwCn0.dc_X5iR_VP_qT0zsiyj_I_OZ2T9FtRU2BBNWN8Bu4GE'; 
const supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

let dadosGlobais = [];
let ehTesoureiro = false;

document.addEventListener('DOMContentLoaded', async () => {
    console.log("Histórico Iniciado");
    await verificarPermissao();
    await carregarHistoricoCompleto();

    // Referências dos Elementos
    const filtroMes = document.getElementById('filtro-mes');
    const filtroTipo = document.getElementById('filtro-tipo');
    const filtroCategoria = document.getElementById('filtro-categoria'); // Novo Filtro
    const searchInput = document.getElementById('search-registros');
    
    // Listeners de Eventos
    if(filtroMes) filtroMes.addEventListener('change', aplicarFiltros);
    if(filtroTipo) filtroTipo.addEventListener('change', aplicarFiltros);
    if(filtroCategoria) filtroCategoria.addEventListener('change', aplicarFiltros); // Escuta mudança na categoria
    if(searchInput) searchInput.addEventListener('input', aplicarFiltros);
});

// --- FUNÇÕES AUXILIARES ---
function formatarDataCorreta(dataString) {
    if (!dataString) return "-";
    const partes = dataString.split('T')[0].split('-');
    return partes.length === 3 ? `${partes[2]}/${partes[1]}/${partes[0]}` : dataString;
}

async function verificarPermissao() {
    const usuarioId = localStorage.getItem('usuario_id');
    if (!usuarioId) return;
    try {
        const { data } = await supabaseClient.from('membros').select('cargo').eq('id', usuarioId).single();
        if (data && data.cargo && data.cargo.toLowerCase().includes('tesoureiro')) ehTesoureiro = true;
    } catch (e) { console.error("Erro permissão:", e); }
}

async function carregarHistoricoCompleto() {
    const container = document.getElementById('lista-historico');
    if(container) container.innerHTML = '<p style="text-align: center; opacity: 0.5; padding: 30px;"><i class="fa-solid fa-spinner fa-spin"></i> Carregando movimentações...</p>';
    
    try {
        const { data: pagamentos, error: errPag } = await supabaseClient.from('pagamentos').select(`id, valor, data_referencia, membros(nome)` ).eq('status', 'pago');
        const { data: transacoes, error: errTrans } = await supabaseClient.from('transacoes').select('*');

        if (errPag || errTrans) throw (errPag || errTrans);

        const listaPagamentos = pagamentos.map(p => ({
            id_real: p.id, tipo: 'entrada', descricao: 'Mensalidade',
            detalhe: p.membros ? p.membros.nome : 'Membro',
            categoria: 'Mensalidade', valor: p.valor, data: p.data_referencia,
            comprovante: null, tabela_origem: 'pagamentos'
        }));

        const listaTransacoes = transacoes.map(t => ({
            id_real: t.id, tipo: t.tipo, descricao: t.descricao,
            detalhe: t.nome || '-', categoria: t.categoria || 'Geral',
            valor: t.valor, data: t.data_transacao,
            comprovante: t.comprovante_url, tabela_origem: 'transacoes'
        }));

        dadosGlobais = [...listaPagamentos, ...listaTransacoes];
        dadosGlobais.sort((a, b) => new Date(b.data) - new Date(a.data));
        aplicarFiltros();
    } catch (error) {
        if(container) container.innerHTML = '<p style="text-align:center; color:#f87171;">Erro de conexão com o servidor.</p>';
    }
}

window.excluirItem = async function(tabela, id) {
    if (!confirm("⚠️ ATENÇÃO: Deseja excluir permanentemente este registro?")) return;
    try {
        const { error } = await supabaseClient.from(tabela).delete().eq('id', id);
        if (error) throw error;
        alert("Registro excluído!");
        await carregarHistoricoCompleto(); 
    } catch (e) { alert("Erro ao excluir: " + e.message); }
};

function renderizarLista(lista) {
    const container = document.getElementById('lista-historico');
    if(!container) return;
    container.innerHTML = lista.length === 0 ? '<p style="text-align:center; opacity:0.5; padding:20px;">Nenhum registro encontrado.</p>' : '';
    
    lista.forEach(item => {
        const isEntrada = item.tipo === 'entrada';
        const sinal = isEntrada ? '+ ' : '- ';
        const dataFormatada = formatarDataCorreta(item.data);
        
        let htmlComprovante = item.comprovante ? 
            `<button class="btn-receipt" onclick="window.open('${item.comprovante}', '_blank')"><i class="fa-solid fa-paperclip"></i></button>` : '';

        let htmlLixeira = ehTesoureiro ? 
            `<button class="btn-delete" onclick="excluirItem('${item.tabela_origem}', ${item.id_real})" title="Excluir"><i class="fa-solid fa-trash"></i></button>` : '';

        const div = document.createElement('div');
        div.className = `history-item ${isEntrada ? 'border-green' : 'border-red'}`;
        div.innerHTML = `
            <div class="item-left">
                <div class="item-icon ${isEntrada ? 'bg-green-soft' : 'bg-red-soft'}"><i class="fa-solid ${isEntrada ? 'fa-arrow-up' : 'fa-arrow-down'}"></i></div>
                <div class="item-details">
                    <h4>${item.descricao}</h4>
                    <div style="display:flex; gap:8px; align-items:center;">
                        <span style="background:rgba(255,255,255,0.1); padding:2px 8px; border-radius:4px; font-size:0.6rem; text-transform:uppercase;">${item.categoria}</span>
                        <small style="opacity:0.7;">${item.detalhe}</small>
                    </div>
                    <p style="font-size:0.7rem; opacity:0.5; margin-top:4px;">${dataFormatada}</p>
                </div>
            </div>
            <div class="item-right">
                <div><span class="item-value ${isEntrada ? 'text-green' : 'text-red'}">${sinal} R$ ${parseFloat(item.valor).toFixed(2)}</span></div>
                <div style="margin-top:5px; display:flex; gap:5px; justify-content:flex-end;">
                    ${htmlComprovante} ${htmlLixeira}
                </div>
            </div>
        `;
        container.appendChild(div);
    });
}

// --- EXPORTAR PDF (TIMES NEW ROMAN + PÁGINA DE ASSINATURA) ---
window.exportarRelatorioPDF = function() {
    const dadosParaImprimir = obterDadosFiltrados();
    if (dadosParaImprimir.length === 0) { alert("Sem dados para gerar relatório."); return; }

    const { jsPDF } = window.jspdf;
    const doc = new jsPDF('p', 'mm', 'a4');
    const caminhoTimbrado = "../../imagens/timbrado.png"; 

    const imgFundo = new Image();
    imgFundo.src = caminhoTimbrado;

    imgFundo.onload = function() {
        try {
            // --- PÁGINA 1: LISTAGEM ---
            doc.addImage(imgFundo, 'PNG', 0, 0, 210, 297); 
            doc.setFont("times", "bold");
            
            let Y = 60; 
            doc.setFontSize(16);
            doc.text("RELATÓRIO FINANCEIRO MENSAL", 105, Y, { align: 'center' });
            
            Y += 10;
            const mesTexto = document.getElementById('filtro-mes').options[document.getElementById('filtro-mes').selectedIndex].text;
            doc.setFontSize(11).setFont("times", "normal");
            doc.text(`Referência: ${mesTexto} / 2026`, 20, Y);
            doc.text(`Gerado em: ${new Date().toLocaleDateString('pt-BR')}`, 190, Y, { align: 'right' });

            let totalEnt = 0, totalSai = 0;
            const corpo = dadosParaImprimir.map(item => {
                const v = parseFloat(item.valor);
                item.tipo === 'entrada' ? totalEnt += v : totalSai += v;
                return [formatarDataCorreta(item.data), item.categoria, item.descricao, item.detalhe, `R$ ${v.toFixed(2)}`];
            });

            doc.autoTable({
                startY: Y + 10,
                head: [['Data', 'Categoria', 'Descrição', 'Origem/Destino', 'Valor']],
                body: corpo,
                theme: 'grid',
                headStyles: { fillColor: [40, 40, 40], font: "times", fontStyle: 'bold' },
                styles: { fontSize: 9, font: "times", backgroundAlpha: 0 }, 
                columnStyles: { 4: { halign: 'right' } },
                didDrawPage: (data) => {
                    if (data.pageNumber > 1) doc.addImage(imgFundo, 'PNG', 0, 0, 210, 297);
                }
            });

            // --- PÁGINA FINAL: ASSINATURAS ---
            doc.addPage();
            doc.addImage(imgFundo, 'PNG', 0, 0, 210, 297); 
            doc.setFont("times", "bold").setFontSize(14).setTextColor(0, 0, 0);
            doc.text("CONCLUSÃO E ASSINATURAS", 105, 60, { align: 'center' });

            let resumoY = 85;
            doc.setFontSize(12).setFont("times", "normal");
            doc.text(`Total de Entradas: R$ ${totalEnt.toFixed(2)}`, 30, resumoY);
            doc.text(`Total de Saídas: R$ ${totalSai.toFixed(2)}`, 30, resumoY + 10);
            
            const saldo = totalEnt - totalSai;
            if (saldo >= 0) doc.setTextColor(0, 100, 0); else doc.setTextColor(150, 0, 0);
            doc.setFont("times", "bold").text(`SALDO FINAL: R$ ${saldo.toFixed(2)}`, 30, resumoY + 20);

            doc.setTextColor(0, 0, 0).setFont("times", "italic").setFontSize(10);
            doc.text("Documento oficial emitido pela Tesouraria do Capítulo TJVF.", 30, resumoY + 40);

            doc.setFont("times", "normal").setFontSize(10);
            doc.line(35, 240, 95, 240);
            doc.text("Tesoureiro", 65, 245, { align: 'center' });
            doc.line(115, 240, 175, 240);
            doc.text("Mestre Conselheiro", 145, 245, { align: 'center' });

            doc.save(`Relatorio_${mesTexto}.pdf`);
        } catch (e) { console.error(e); alert("Erro ao gerar PDF."); }
    };
    imgFundo.onerror = () => alert("Erro: imagem 'timbrado.png' não encontrada.");
};

// --- FUNÇÃO DE FILTRO ATUALIZADA (COM CATEGORIA) ---
function aplicarFiltros() {
    const filtrados = obterDadosFiltrados();
    renderizarLista(filtrados);
    atualizarResumo(filtrados);
}

function atualizarResumo(lista) {
    let ent = 0, sai = 0;
    lista.forEach(i => { i.tipo === 'entrada' ? ent += parseFloat(i.valor) : sai += parseFloat(i.valor); });
    document.getElementById('resumo-entradas').innerText = ent.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
    document.getElementById('resumo-saidas').innerText = sai.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function obterDadosFiltrados() {
    const mesFiltro = document.getElementById('filtro-mes').value;
    const tipoFiltro = document.getElementById('filtro-tipo').value;
    const categoriaFiltro = document.getElementById('filtro-categoria') ? document.getElementById('filtro-categoria').value : 'todos';
    const busca = document.getElementById('search-registros').value.toLowerCase();

    return dadosGlobais.filter(item => {
        // Objeto de data para extrair o mês corretamente
        const dataObjeto = new Date(item.data + 'T12:00:00');
        const mesItem = String(dataObjeto.getMonth() + 1).padStart(2, '0');
        
        // Lógica de Filtragem Cruzada
        if (mesFiltro !== 'todos' && mesItem !== mesFiltro) return false;
        if (tipoFiltro !== 'todos' && item.tipo !== tipoFiltro) return false;
        if (categoriaFiltro !== 'todos' && item.categoria !== categoriaFiltro) return false;
        
        const buscaString = `${item.descricao} ${item.detalhe} ${item.categoria}`.toLowerCase();
        return buscaString.includes(busca);
    });
}