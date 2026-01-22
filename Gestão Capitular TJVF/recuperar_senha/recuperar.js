// CONFIGURAÇÃO SUPABASE
const SUPABASE_URL = 'http://177.153.69.201:8000'; 
// Sua chave
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyAgCiAgICAicm9sZSI6ICJhbm9uIiwKICAgICJpc3MiOiAic3VwYWJhc2UtZGVtbyIsCiAgICAiaWF0IjogMTY0MTc2OTIwMCwKICAgICJleHAiOiAxNzk5NTM1NjAwCn0.dc_X5iR_VP_qT0zsiyj_I_OZ2T9FtRU2BBNWN8Bu4GE'; 

// URL do n8n
const N8N_WEBHOOK = 'http://177.153.69.201:5678/webhook/recuperar-senha';

const supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

async function solicitarRecuperacao() {
    const inputVal = document.getElementById('recovery-input').value.trim();
    const btn = document.querySelector('.btn-login');

    if (!inputVal) {
        alert("Por favor, digite alguma informação.");
        return;
    }

    btn.innerText = "Processando...";
    btn.disabled = true;

    try {
        console.log("🔍 Buscando usuário:", inputVal); // LOG 1: O que foi digitado

        // 1. Busca usuário no Banco
        let query = supabaseClient.from('membros').select('id, nome, email, id_demolay');

        if (inputVal.includes('@')) {
            query = query.eq('email', inputVal);
        } else {
            const numeros = inputVal.replace(/\D/g, ''); 
            query = query.or(`id_demolay.eq.${numeros},cpf.eq.${numeros}`);
        }

        const { data, error } = await query.single();

        if (error || !data) throw new Error("Usuário não encontrado.");
        if (!data.email) {
            alert("Usuário sem e-mail cadastrado.");
            return;
        }

        console.log("👤 Usuário encontrado:", data.nome); // LOG 2: Quem foi achado

        // 2. Gera o Link
        const pastaAtual = window.location.pathname.substring(0, window.location.pathname.lastIndexOf('/'));
        const linkReset = `${window.location.origin}${pastaAtual}/nova-senha.html?uid=${data.id}`;

        // 3. Prepara os dados (Payload)
        const dadosParaEnvio = {
            nome: data.nome,
            email: data.email,
            link: linkReset
        };

        // --- LOG IMPORTANTE: MOSTRA NO CONSOLE O QUE VAI PRO N8N ---
        console.log("🚀 ENVIANDO PARA O N8N:", dadosParaEnvio);

        // 4. Manda para o n8n
        const resposta = await fetch(N8N_WEBHOOK, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(dadosParaEnvio)
        });

        if (resposta.ok) {
            console.log("✅ Sucesso! O n8n recebeu os dados (Status 200).");
            alert(`Solicitação enviada com sucesso!\nVerifique o e-mail: ${data.email}`);
        } else {
            console.error("❌ Erro no n8n:", resposta.status, resposta.statusText);
            alert("O n8n retornou um erro. Verifique o console.");
        }
        
    } catch (erro) {
        console.error("❌ ERRO NO PROCESSO:", erro);
        alert("Erro ao processar. Verifique o console (F12).");
    } finally {
        btn.innerText = "ENVIAR LINK";
        btn.disabled = false;
    }
}