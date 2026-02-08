import mysql from 'mysql2/promise';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DB_HOST = process.env.DB_HOST || 'localhost';
const DB_USER = process.env.DB_USER || 'chope_user';
const DB_PASSWORD = process.env.DB_PASSWORD || '';
const DB_NAME = process.env.DB_NAME || 'nosso_chope_bot';

// Função para parsear CSV simples
function parseCSV(conteudo) {
  const linhas = conteudo.split('\n').filter(l => l.trim());
  const [cabecalho, ...dados] = linhas;
  
  const colunas = cabecalho.split(',').map(c => c.trim());
  
  return dados.map(linha => {
    const valores = linha.split(',').map(v => v.trim());
    const obj = {};
    colunas.forEach((col, idx) => {
      obj[col] = valores[idx] || '';
    });
    return obj;
  });
}

async function importarLocalidades() {
  let conexao;

  try {
    console.log('🔌 Conectando ao banco de dados...');
    conexao = await mysql.createConnection({
      host: DB_HOST,
      user: DB_USER,
      password: DB_PASSWORD,
      database: DB_NAME,
    });
    console.log('✅ Conectado com sucesso!');

    // Ler arquivo CSV
    const caminhoCSV = path.join(__dirname, '../FretesReferenciaNossoChope-Página1.csv');
    
    if (!fs.existsSync(caminhoCSV)) {
      console.error(`❌ Arquivo CSV não encontrado: ${caminhoCSV}`);
      process.exit(1);
    }

    console.log(`📂 Lendo arquivo: ${caminhoCSV}`);
    const conteudoCSV = fs.readFileSync(caminhoCSV, 'utf-8');
    
    // Parse CSV
    const registros = parseCSV(conteudoCSV);

    console.log(`\n📥 Importando ${registros.length} localidades...`);

    // Limpar tabela
    console.log('🗑️  Limpando tabela de localidades...');
    await conexao.execute('DELETE FROM localidades');

    // Inserir dados
    let inseridos = 0;
    let erros = 0;

    for (const registro of registros) {
      try {
        const bairro = registro.bairro?.trim();
        const cidade = registro.cidade?.trim();
        let frete = registro.frete?.trim() || 'Grátis';
        
        // Normalizar valor de frete
        let freteNumerico = 0;
        if (frete !== 'Grátis' && frete !== '') {
          // Extrair número do formato "R$ 50,00"
          const match = frete.match(/[\d.,]+/);
          if (match) {
            freteNumerico = parseFloat(match[0].replace('.', '').replace(',', '.'));
          }
        }

        if (bairro && cidade) {
          await conexao.execute(
            'INSERT INTO localidades (bairro, cidade, frete, freteNumerico) VALUES (?, ?, ?, ?)',
            [bairro, cidade, frete, freteNumerico]
          );
          inseridos++;
        }
      } catch (erro) {
        erros++;
        // Silenciosamente ignorar duplicatas
      }
    }

    console.log(`\n✅ Importação concluída!`);
    console.log(`📊 Total inserido: ${inseridos}`);
    if (erros > 0) {
      console.log(`⚠️  Total de erros: ${erros}`);
    }

    // Verificar total
    const [resultado] = await conexao.execute('SELECT COUNT(*) as total FROM localidades');
    console.log(`📊 Total de localidades no banco: ${resultado[0].total}`);

  } catch (erro) {
    console.error('❌ Erro:', erro.message);
    process.exit(1);
  } finally {
    if (conexao) {
      console.log('🔌 Conexão fechada');
      await conexao.end();
    }
  }
}

importarLocalidades();
