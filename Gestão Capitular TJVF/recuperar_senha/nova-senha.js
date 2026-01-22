// --- CONFIGURAÇÃO ---
const SUPABASE_URL = 'http://177.153.69.201:8000'; 
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyAgCiAgICAicm9sZSI6ICJhbm9uIiwKICAgICJpc3MiOiAic3VwYWJhc2UtZGVtbyIsCiAgICAiaWF0IjogMTY0MTc2OTIwMCwKICAgICJleHAiOiAxNzk5NTM1NjAwCn0.dc_X5iR_VP_qT0zsiyj_I_OZ2T9FtRU2BBNWN8Bu4GE'; // <--- COLE SUA CHAVE AQUI

const supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

// 1. Pega o ID do usuário da URL (ex: nova-senha.html?uid=123)
const params = new URLSearchParams(window.location.search);
const userId = params.get('uid');

// Se tentar acessar sem link, esconde o formulário e mostra erro
if (!userId) {
    document.getElementById('form-nova-senha').style.display = 'none';
    document.getElementById('status-msg').innerHTML = `
        <span style='color:red; font-weight:bold;'>Link inválido.</span><br>
        Comece pelo 'Esqueci a Senha' na tela de login.
        <br><br>
        <a href="../index.html" style="color:#007bff;">Voltar ao Login</a>
    `;
}

async function salvarNovaSenha() {
    const senha1 = document.getElementById('new-password').value;
    const senha2 = document.getElementById('confirm-password').value;
    const btn = document.querySelector('.btn-login');

    // Validações
    if (senha1 !== senha2) {
        alert("As senhas não são iguais!");
        return;
    }
    if (senha1.length < 3) {
        alert("A senha precisa ter pelo menos 3 caracteres.");
        return;
    }

    btn.innerText = "Salvando...";
    btn.disabled = true;

    try {
        // ATUALIZA NO SUPABASE
        const { error } = await supabaseClient
            .from('membros')
            .update({ senha: senha1 })
            .eq('id', userId); // Usa o ID que veio da URL

        if (error) throw error;

        // Sucesso!
        document.querySelector('.login-card').innerHTML = `
            <h2 style="color: #10b981">Sucesso!</h2>
            <p>Senha alterada com sucesso.</p>
            <a href="../index.html" class="btn-login" style="display:block; text-decoration:none; margin-top:20px; text-align:center;">Ir para o Login</a>
        `;

    } catch (erro) {
        console.error(erro);
        alert("Erro ao salvar. Tente novamente.");
        btn.innerText = "SALVAR NOVA SENHA";
        btn.disabled = false;
    }
}