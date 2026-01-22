// --- CONFIGURAÇÃO DO SUPABASE ---
const SUPABASE_URL = 'http://177.153.69.201:8000'; 
// Chave API (com limpeza automática)
const RAW_KEY = `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyAgCiAgICAicm9sZSI6ICJhbm9uIiwKICAgICJpc3MiOiAic3VwYWJhc2UtZGVtbyIsCiAgICAiaWF0IjogMTY0MTc2OTIwMCwKICAgICJleHAiOiAxNzk5NTM1NjAwCn0.dc_X5iR_VP_qT0zsiyj_I_OZ2T9FtRU2BBNWN8Bu4GE`;
const SUPABASE_KEY = RAW_KEY.replace(/\s/g, ''); 

const supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

// --- VARIÁVEIS GLOBAIS ---
let meuGrafico = null;
let chavePixAtual = "Carregando...";
let valorMensalidadeConfig = "0.00";

// --- INICIALIZAÇÃO ---
document.addEventListener('DOMContentLoaded', async () => {
    console.log("Sistema Iniciado - Painel do Membro Completo");
    
    const usuarioId = localStorage.getItem('usuario_id');
    if (!usuarioId) {
        window.location.href = "../../index.html";
        return;
    }

    // Carrega tudo em paralelo
    await Promise.all([
        carregarPerfil(usuarioId),
        carregarFinanceiro(usuarioId),
        carregarConfiguracoes() // Busca Chave PIX e Valor
    ]);
});

// ============================================================
// 1. LÓGICA DE EXIBIÇÃO DE DADOS (DASHBOARD)
// ============================================================

async function carregarPerfil(id) {
    try {
        const { data: usuario } = await supabaseClient
            .from('membros').select('nome, cargo').eq('id', id).single();

        if (usuario) {
            const nome = usuario.nome.split(' ')[0];
            const elNome = document.getElementById('user-name');
            if (elNome) elNome.innerText = nome;
            
            const elSaudacao = document.getElementById('saudacao-texto');
            if (elSaudacao) elSaudacao.innerText = `Bem-vindo, ${nome}`;
            
            const elRole = document.getElementById('user-role');
            if (elRole) elRole.innerText = usuario.cargo || 'Membro';
        }
    } catch (e) { console.error("Erro perfil:", e); }
}

async function carregarFinanceiro(id) {
    try {
        const [resPag, resTrans, resFatura] = await Promise.all([
            supabaseClient.from('pagamentos').select('valor').eq('status', 'pago'),
            supabaseClient.from('transacoes').select('*'),
            supabaseClient.from('pagamentos').select('status').eq('membro_id', id).order('id', { ascending: false }).limit(1)
        ]);

        // A. SALDO
        let saldo = 0;
        let categorias = {};

        if (resPag.data) resPag.data.forEach(p => saldo += parseFloat(p.valor || 0));

        if (resTrans.data) {
            resTrans.data.forEach(t => {
                const val = parseFloat(t.valor || 0);
                if (t.tipo === 'entrada') saldo += val;
                else {
                    saldo -= val;
                    const cat = t.categoria || 'Geral';
                    categorias[cat] = (categorias[cat] || 0) + val;
                }
            });
        }

        const elSaldo = document.getElementById('saldo-total');
        if (elSaldo) {
            elSaldo.innerText = saldo.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
            elSaldo.style.color = saldo >= 0 ? '#4ade80' : '#f87171';
        }

        // B. STATUS FATURA (CORES)
        const topoStatus = document.getElementById('status-fatura-topo');
        const cardStatus = document.getElementById('status-fatura-card');
        
        if (resFatura.data && resFatura.data.length > 0) {
            const statusReal = resFatura.data[0].status.toLowerCase();
            let config = { 
                textoTopo: 'Pendente', corTopo: '#fb923c', 
                textoCard: 'Em Aberto', corCardBg: 'rgba(251, 146, 60, 0.15)', corCardTexto: '#fb923c', corCardBorda: 'rgba(251, 146, 60, 0.3)' 
            };

            if (statusReal === 'pago') {
                config = { 
                    textoTopo: 'Em Dia', corTopo: '#4ade80', 
                    textoCard: 'Confirmado', corCardBg: 'rgba(74, 222, 128, 0.15)', corCardTexto: '#4ade80', corCardBorda: 'rgba(74, 222, 128, 0.3)' 
                };
            } else if (statusReal === 'analise' || statusReal === 'aguardando') {
                config = { 
                    textoTopo: 'Em Análise', corTopo: '#60a5fa', 
                    textoCard: 'Aguardando Aprovação', corCardBg: 'rgba(96, 165, 250, 0.15)', corCardTexto: '#60a5fa', corCardBorda: 'rgba(96, 165, 250, 0.3)' 
                };
            }

            if (topoStatus) { topoStatus.innerText = config.textoTopo; topoStatus.style.color = config.corTopo; }
            if (cardStatus) {
                cardStatus.innerText = config.textoCard;
                cardStatus.style.backgroundColor = config.corCardBg;
                cardStatus.style.color = config.corCardTexto;
                cardStatus.style.border = `1px solid ${config.corCardBorda}`;
                cardStatus.className = 'badge-fatura'; 
            }
        } else {
            if (topoStatus) { topoStatus.innerText = "---"; topoStatus.style.color = "white"; }
            if (cardStatus) { cardStatus.innerText = "Sem faturas"; cardStatus.style.backgroundColor = "transparent"; }
        }

        gerarGrafico(categorias);

    } catch (e) { console.error("Erro financeiro:", e); }
}

function gerarGrafico(dados) {
    const canvas = document.getElementById('financeChart');
    if (!canvas) return;

    const labels = Object.keys(dados);
    const valores = Object.values(dados);
    const temDados = labels.length > 0;

    if (meuGrafico) meuGrafico.destroy();

    const ctx = canvas.getContext('2d');
    meuGrafico = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: temDados ? labels : ['Sem Gastos'],
            datasets: [{
                data: temDados ? valores : [1],
                backgroundColor: temDados ? 
                    ['#60a5fa', '#4ade80', '#fb923c', '#f87171', '#c084fc'] : ['#333'],
                borderWidth: 0, hoverOffset: 10
            }]
        },
        options: {
            responsive: true, maintainAspectRatio: false,
            plugins: { legend: { position: 'right', labels: { color: 'white', boxWidth: 10 } } },
            cutout: '75%', layout: { padding: 0 }
        }
    });
}

// ============================================================
// 2. LÓGICA DOS MODAIS E PAGAMENTO
// ============================================================

// A. Carregar Configurações (PIX e Valor)
async function carregarConfiguracoes() {
    try {
        const { data } = await supabaseClient.from('config_tesouraria').select('*').single();
        if(data) {
            chavePixAtual = data.chave_pix || "Chave não configurada";
            valorMensalidadeConfig = parseFloat(data.valor_mensalidade).toFixed(2);
            
            // Atualiza display no modal lista
            const elValorModal = document.getElementById('modal-valor-base');
            if(elValorModal) elValorModal.innerText = `R$ ${valorMensalidadeConfig.replace('.', ',')}`;
        }
    } catch (e) { console.log("Erro config:", e); }
}

// B. Modal Lista de Faturas
async function abrirModalFaturas() {
    document.getElementById('modal-faturas').style.display = 'flex';
    const container = document.getElementById('lista-faturas-container');
    container.innerHTML = '<p style="text-align:center; opacity:0.5;">Carregando...</p>';
    
    const uid = localStorage.getItem('usuario_id');
    const { data: faturas } = await supabaseClient
        .from('pagamentos')
        .select('*')
        .eq('membro_id', uid)
        .order('data_referencia', {ascending: false});

    container.innerHTML = '';
    if(!faturas || faturas.length === 0) {
        container.innerHTML = '<p style="text-align:center;">Nenhuma mensalidade gerada.</p>';
        return;
    }

    faturas.forEach(f => {
        const data = new Date(f.data_referencia).toLocaleDateString('pt-BR', {month:'long', year:'numeric'});
        const valor = parseFloat(f.valor).toLocaleString('pt-BR', {style:'currency', currency:'BRL'});
        const st = f.status.toLowerCase();
        
        let acao = `<span style="font-size:0.8rem; color:#fb923c;">Pendente</span>`;
        
        if(st === 'pendente') {
            acao = `<button class="btn-pagar-small" onclick="abrirModalPagar('${f.id}')">Pagar</button>`;
        } else if(st === 'analise' || st === 'aguardando') {
            acao = `<span style="font-size:0.8rem; color:#60a5fa;"><i class="fa-solid fa-clock"></i> Análise</span>`;
        } else if(st === 'pago') {
            acao = `<span style="font-size:0.8rem; color:#4ade80;"><i class="fa-solid fa-check"></i> Pago</span>`;
        }

        const div = document.createElement('div');
        div.className = 'fatura-item';
        div.innerHTML = `
            <div>
                <h4 style="margin:0; font-size:0.9rem; text-transform:capitalize;">${data}</h4>
                <small style="opacity:0.6;">${valor}</small>
            </div>
            ${acao}
        `;
        container.appendChild(div);
    });
}

function fecharModalFaturas() { document.getElementById('modal-faturas').style.display = 'none'; }

// C. Modal de Pagamento (PIX / Dinheiro)
function abrirModalPagar(idFatura) {
    document.getElementById('id-fatura-selecionada').value = idFatura;
    document.getElementById('chave-pix-input').value = chavePixAtual;
    
    // Mostra o valor grande
    const elDisplay = document.getElementById('pagar-valor-display');
    if(elDisplay) elDisplay.innerText = `R$ ${valorMensalidadeConfig.replace('.', ',')}`;
    
    // Reseta para PIX
    alternarMetodo('pix');
    
    document.getElementById('modal-pagar').style.display = 'flex';
}

function fecharModalPagar() { document.getElementById('modal-pagar').style.display = 'none'; }

function alternarMetodo(metodo) {
    document.getElementById('metodo-selecionado').value = metodo;

    // Atualiza botões
    document.querySelectorAll('.payment-option').forEach(el => el.classList.remove('active'));
    document.getElementById(`opt-${metodo}`).classList.add('active');

    // Troca as áreas
    if (metodo === 'pix') {
        document.getElementById('area-pix').style.display = 'block';
        document.getElementById('area-dinheiro').style.display = 'none';
    } else {
        document.getElementById('area-pix').style.display = 'none';
        document.getElementById('area-dinheiro').style.display = 'block';
    }
}

function copiarPix() {
    const cp = document.getElementById('chave-pix-input');
    cp.select(); 
    navigator.clipboard.writeText(cp.value);
    alert("Chave PIX copiada!");
}

// Input de arquivo (Visual)
const inputFile = document.getElementById('arquivo-comprovante');
if(inputFile) {
    inputFile.addEventListener('change', function(e){
        if(e.target.files.length) {
            const label = document.getElementById('file-label');
            label.innerText = e.target.files[0].name;
            label.style.color = "#4ade80";
        }
    });
}

// D. Confirmar Pagamento
async function confirmarPagamento() {
    const id = document.getElementById('id-fatura-selecionada').value;
    const metodo = document.getElementById('metodo-selecionado').value;
    
    const btn = document.querySelector('.btn-save-modal');
    const textoOriginal = btn.innerHTML;
    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Processando...'; 
    btn.disabled = true;

    try {
        let updateData = { status: 'analise' }; 

        if (metodo === 'pix') {
            const file = document.getElementById('arquivo-comprovante').files[0];
            if (!file) {
                alert("Por favor, anexe o comprovante do PIX.");
                throw new Error("Sem arquivo");
            }
            console.log("Comprovante PIX selecionado:", file.name);
        } else {
            const dataEntrega = document.getElementById('dinheiro-data').value;
            const localEntrega = document.getElementById('dinheiro-local').value;
            if (!dataEntrega || !localEntrega) {
                alert("Por favor, preencha a data e o local da entrega.");
                throw new Error("Dados incompletos");
            }
            console.log(`Pagamento em Dinheiro agendado: ${dataEntrega} - ${localEntrega}`);
        }

        // Atualiza no Banco
        const { error } = await supabaseClient
            .from('pagamentos')
            .update(updateData)
            .eq('id', id);

        if (error) throw error;

        alert(metodo === 'pix' ? "Comprovante enviado com sucesso!" : "Entrega agendada! O tesoureiro foi notificado.");
        
        fecharModalPagar();
        fecharModalFaturas();
        
        // Atualiza Dashboard
        const uid = localStorage.getItem('usuario_id');
        carregarFinanceiro(uid);

    } catch (e) {
        if (e.message !== "Sem arquivo" && e.message !== "Dados incompletos") {
            console.error("Erro:", e);
            alert("Erro ao processar pagamento. Tente novamente.");
        }
    } finally {
        btn.innerHTML = textoOriginal;
        btn.disabled = false;
    }
}