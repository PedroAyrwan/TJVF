// ARQUIVO: inicio/inicio.js

// --- CONFIGURAÇÃO ---
const SUPABASE_URL = 'http://177.153.69.201:8000'; 
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyAgCiAgICAicm9sZSI6ICJhbm9uIiwKICAgICJpc3MiOiAic3VwYWJhc2UtZGVtbyIsCiAgICAiaWF0IjogMTY0MTc2OTIwMCwKICAgICJleHAiOiAxNzk5NTM1NjAwCn0.dc_X5iR_VP_qT0zsiyj_I_OZ2T9FtRU2BBNWN8Bu4GE'; 

const supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

document.addEventListener('DOMContentLoaded', async () => {
    // 1. Verifica se tem ID salvo
    const usuarioId = localStorage.getItem('usuario_id');

    if (!usuarioId) {
        window.location.href = '../index.html';
        return;
    }

    // 2. Carrega os dados
    await carregarPerfil(usuarioId);
});

async function carregarPerfil(id) {
    try {
        const { data: usuario, error } = await supabaseClient
            .from('membros')
            .select('nome, id_demolay, foto, cargo') 
            .eq('id', id)
            .single();

        if (error || !usuario) {
            throw new Error("Usuário não encontrado.");
        }

        atualizarTela(usuario);

    } catch (erro) {
        console.error("Erro ao carregar perfil:", erro);
    }
}

function atualizarTela(usuario) {
    // 1. Define a saudação
    const hora = new Date().getHours();
    let saudacao = "Olá";
    
    if (hora >= 5 && hora < 12) saudacao = "Bom dia";
    else if (hora >= 12 && hora < 18) saudacao = "Boa tarde";
    else saudacao = "Boa noite";

    const primeiroNome = usuario.nome.split(' ')[0];

    // 2. Atualiza textos da tela
    document.getElementById('saudacao-texto').innerText = `${saudacao},`;
    document.getElementById('user-name').innerText = primeiroNome;
    
    // 3. LOGICA DO CARGO
    const cargoUsuario = usuario.cargo || "Membro"; 
    
    const elCargo = document.getElementById('user-role');
    if(elCargo) elCargo.innerText = cargoUsuario;

    // Salva o cargo para uso futuro
    localStorage.setItem('userRole', cargoUsuario);

    // --- MUDANÇA AQUI: PERMISSÃO EXCLUSIVA ---
    const cardAdmin = document.getElementById('card-admin');
    
    if (cardAdmin) {
        // Agora a lista contém APENAS 'Tesoureiro'
        // Mestre Conselheiro e outros cargos foram removidos desta lista.
        const cargosPermitidos = ['Tesoureiro'];

        // Normalizamos para minúsculas para evitar erro se estiver escrito "tesoureiro" no banco
        if (cargosPermitidos.includes(cargoUsuario) || cargoUsuario.toLowerCase() === 'tesoureiro') {
            cardAdmin.style.display = 'flex'; 
        } else {
            cardAdmin.style.display = 'none';
        }
    }

    // 4. ATUALIZA FOTO
    const imgAvatar = document.getElementById('header-avatar');
    if (imgAvatar) {
        if (usuario.foto) {
            imgAvatar.src = usuario.foto + '?t=' + new Date().getTime();
        } else {
            imgAvatar.src = '../imagens/icon-padrão.png';
        }
    }
}

function fazerLogout() {
    localStorage.removeItem('usuario_id');
    localStorage.removeItem('usuario_tjvf');
    localStorage.removeItem('userRole');
    window.location.href = '../index.html';
}