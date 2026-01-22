// ARQUIVO: script.js

// CONFIGURAÇÃO
const SUPABASE_URL = 'http://177.153.69.201:8000'; 
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyAgCiAgICAicm9sZSI6ICJhbm9uIiwKICAgICJpc3MiOiAic3VwYWJhc2UtZGVtbyIsCiAgICAiaWF0IjogMTY0MTc2OTIwMCwKICAgICJleHAiOiAxNzk5NTM1NjAwCn0.dc_X5iR_VP_qT0zsiyj_I_OZ2T9FtRU2BBNWN8Bu4GE';

const supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

async function fazerLogin() {
    const idInput = document.getElementById('id-demolay').value;
    const senhaInput = document.getElementById('password').value;
    const btn = document.querySelector('.btn-login');

    if (!idInput || !senhaInput) {
        alert("Preencha todos os campos!");
        return;
    }

    const textoOriginal = btn.innerText;
    btn.innerText = "Entrando...";
    btn.disabled = true;

    try {
        const { data, error } = await supabaseClient
            .from('membros')
            .select('*')
            .eq('id_demolay', idInput)
            .eq('senha', senhaInput)
            .single();

        if (error || !data) throw error;

        // --- A CORREÇÃO ESTÁ AQUI ---
        // 1. Salva o ID separado (é isso que o inicio.js procura!)
        localStorage.setItem('usuario_id', data.id);
        
        // 2. Salva o resto dos dados (pode ser útil depois)
        localStorage.setItem('usuario_tjvf', JSON.stringify(data));
        
        // 3. Redireciona
        window.location.href = "inicio/inicio.html";

    } catch (erro) {
        alert("Erro: ID ou Senha incorretos.");
        console.error(erro);
        
        btn.innerText = textoOriginal;
        btn.disabled = false;
    }
}