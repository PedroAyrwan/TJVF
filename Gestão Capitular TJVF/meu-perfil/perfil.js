// ARQUIVO: meu-perfil/perfil.js

// --- CONFIGURAÇÃO ---
const SUPABASE_URL = 'http://177.153.69.201:8000'; 
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyAgCiAgICAicm9sZSI6ICJhbm9uIiwKICAgICJpc3MiOiAic3VwYWJhc2UtZGVtbyIsCiAgICAiaWF0IjogMTY0MTc2OTIwMCwKICAgICJleHAiOiAxNzk5NTM1NjAwCn0.dc_X5iR_VP_qT0zsiyj_I_OZ2T9FtRU2BBNWN8Bu4GE'; 
const supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

// --- AO CARREGAR A PÁGINA ---
document.addEventListener('DOMContentLoaded', async () => {
    // 1. Verifica se está logado
    const usuarioId = localStorage.getItem('usuario_id');
    if (!usuarioId) {
        window.location.href = '../index.html';
        return;
    }
    // 2. Carrega os dados
    await carregarDados(usuarioId);
});

// --- FUNÇÃO 1: CARREGAR DADOS DO BANCO ---
async function carregarDados(id) {
    try {
        const { data: usuario, error } = await supabaseClient
            .from('membros')
            .select('*') 
            .eq('id', id)
            .single();

        if (error) throw error;

        // --- PREENCHE OS DADOS FIXOS ---
        document.getElementById('display-name').innerText = usuario.nome.split(' ')[0];
        document.getElementById('display-role').innerText = usuario.cargo || "Membro";
        
        document.getElementById('nome').value = usuario.nome;
        document.getElementById('id_demolay').value = usuario.id_demolay;
        document.getElementById('cargo_oficial').value = usuario.cargo || "Membro Ativo";

        // --- PREENCHE OS DADOS EDITÁVEIS ---
        document.getElementById('email').value = usuario.email || "";
        document.getElementById('telefone').value = usuario.telefone || "";
        document.getElementById('cpf').value = usuario.cpf || "";
        document.getElementById('nascimento').value = usuario.data_nascimento || "";

        // Limpa o campo de senha (segurança)
        const campoSenha = document.getElementById('nova_senha');
        if (campoSenha) campoSenha.value = ""; 

        // --- LÓGICA DA FOTO ---
        const imgAvatar = document.getElementById('img-avatar');
        
        if (usuario.foto) {
            imgAvatar.src = usuario.foto + '?t=' + new Date().getTime();
        } else {
            imgAvatar.src = '../imagens/icon-padrão.png';
        }

    } catch (erro) {
        console.error("Erro ao carregar:", erro);
    }
}

// --- FUNÇÃO 2: SALVAR DADOS (INCLUI SENHA AGORA) ---
async function salvarDados() {
    const btn = document.getElementById('btn-salvar');
    const originalText = btn.innerText;
    
    btn.innerText = "Salvando...";
    btn.disabled = true;

    try {
        const usuarioId = localStorage.getItem('usuario_id');
        
        // Pega os valores dos campos
        const novoEmail = document.getElementById('email').value;
        const novoTelefone = document.getElementById('telefone').value;
        const novoCpf = document.getElementById('cpf').value;
        const novoNascimento = document.getElementById('nascimento').value;
        
        // Pega a senha (se existir o campo no HTML)
        const campoSenha = document.getElementById('nova_senha');
        const novaSenha = campoSenha ? campoSenha.value : "";

        // Monta o objeto de atualização básico
        const dadosParaAtualizar = {
            email: novoEmail,
            telefone: novoTelefone,
            cpf: novoCpf,
            data_nascimento: novoNascimento ? novoNascimento : null
        };

        // LÓGICA DA SENHA: Só adiciona ao envio se o usuário digitou algo
        if (novaSenha && novaSenha.trim() !== "") {
            dadosParaAtualizar.senha = novaSenha;
        }

        // Envia para o Supabase
        const { error } = await supabaseClient
            .from('membros')
            .update(dadosParaAtualizar) 
            .eq('id', usuarioId);

        if (error) throw error;
        
        alert("✅ Dados salvos com sucesso!");
        
        // Limpa o campo de senha após salvar
        if (campoSenha) campoSenha.value = "";

    } catch (erro) {
        alert("Erro ao salvar: " + erro.message);
        console.error(erro);
    } finally {
        btn.innerText = originalText;
        btn.disabled = false;
    }
}

// --- FUNÇÃO 3: SUBIR FOTO ---
async function subirFoto() {
    const input = document.getElementById('input-foto');
    const arquivo = input.files[0];
    const usuarioId = localStorage.getItem('usuario_id');

    if (!arquivo) return; 

    const btnCamera = document.querySelector('.edit-avatar-btn');
    btnCamera.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i>';

    try {
        const nomeArquivo = `avatar_${usuarioId}`; 

        const { data, error } = await supabaseClient
            .storage
            .from('avatars') 
            .upload(nomeArquivo, arquivo, {
                upsert: true 
            });

        if (error) throw error;

        const { data: urlData } = supabaseClient
            .storage
            .from('avatars')
            .getPublicUrl(nomeArquivo);
            
        const linkFoto = urlData.publicUrl;

        const { error: dbError } = await supabaseClient
            .from('membros')
            .update({ foto: linkFoto })
            .eq('id', usuarioId);

        if (dbError) throw dbError;

        document.getElementById('img-avatar').src = linkFoto + '?t=' + new Date().getTime();
        
        alert("📸 Foto atualizada!");

    } catch (erro) {
        console.error(erro);
        alert("Erro ao subir foto: " + erro.message);
    } finally {
        btnCamera.innerHTML = '<i class="fa-solid fa-camera"></i>';
    }
}