<div align="center">
  <h1>🌵 Sacramento RPG</h1>
  <h3>Sistema Não-Oficial para Foundry VTT</h3>
</div>

Um sistema customizado e automatizado para jogar o **Sacramento RPG** — o RPG de faroeste brasileiro com temática de sobrevivência e redenção, criado por Thiago "Calango" Elias e Ramon Mineiro (publicado pela Jambô Editora) — diretamente no Foundry Virtual Tabletop.

---

## 🔥 Características do Sistema

O sistema foi inteiramente construído com a arquitetura moderna do Foundry (DataModels) e desenhado para capturar a estética sombria e violenta do Oeste Selvagem.

* **Fichas Personalizadas:** Suporte nativo completo com design imersivo para **Personagens Jogadores**, **NPCs/Monstros** e **Montarias**.
* **Automações de Dano e Dor:** O sistema calcula de forma inteligente a absorção por Proteções e cuida do *Overflow de Dor* (transbordamento automático de dano para a Vida quando a Dor atinge o limite).
* **Compêndios Ricos em Conteúdo:** Bancos de dados repletos com Armas, Habilidades, Itens de Armazém, Roupas, Consumíveis, e um catálogo completo de NPCs prontos (Boinas Brancas, Novos Sagrados, Lendas Selvagens, etc).
* **Sistema de Duelo e Redenção:** Abas e campos nas fichas dedicados para controle de Trilhas de Redenção, Cartas de Sina e *status* de Duelo.
* **Macros Nativas:** Um compêndio completo de macros para gerenciar habilidades especiais (como Gatilho Furioso, Coldre de Sabão), iniciativas personalizadas com baralho e rolagem rápida de ataques.

---

## 📥 Como Instalar no Foundry VTT

Como este projeto é independente, a instalação é feita diretamente via Link de Manifesto (URL) no seu Foundry.

### Método 1: Instalação por Link (Recomendado)
1. Abra seu **Foundry VTT** e vá para a aba **Sistemas de Jogo** (Game Systems).
2. Clique no botão **Instalar Sistema** (Install System).
3. Na janela que aparecer, cole o link abaixo no campo **URL de Manifesto** (Manifest URL), localizado no rodapé da janela:
   ```text
   https://raw.githubusercontent.com/Crespo7777/Sacramento-rpg-module/main/system.json
   ```
4. Clique em **Instalar**. O Foundry baixará a versão mais recente automaticamente.

### Método 2: Instalação Manual (Local)
1. Faça o download deste repositório em formato `.zip`.
2. Abra a pasta de dados de usuário do seu Foundry e acesse a pasta `Data/systems/`.
3. Extraia o conteúdo do zip ali dentro.
4. **IMPORTANTE:** Renomeie a pasta extraída obrigatoriamente para `sacramento-rpg`. O Foundry exige que o nome da pasta seja idêntico ao ID do sistema.
5. Inicie seu Foundry VTT e crie um novo mundo escolhendo "Sacramento RPG".

---

## 🛠️ Tecnologias Utilizadas
* **Foundry VTT v11+ / v13:** Baseado puramente nos modernos `TypeDataModels`.
* **Handlebars & CSS:** Interfaces de ficha estilizadas para casar com as cores do livro.
* **Python LevelDB Generators:** Scripts Python integrados usados para converter, sincronizar e gerar compêndios de forma programática.

---

## ⚖️ Direitos Autorais e Licença

**Este é um projeto feito por fãs e não possui fins lucrativos.**
Todo o universo, mecânicas, lore e os textos do Sacramento RPG são propriedades intelectuais exclusivas de **Thiago "Calango" Elias, Ramon Mineiro** e da **Jambô Editora**.

*Atenção:* Este módulo de sistema visa automatizar cálculos numéricos e integrar as fichas à mesa virtual. Ele não substitui o livro de regras. Para compreender as mecânicas, cenário e desfrutar do jogo adequadamente, é vital possuir o **Livro Básico do Sacramento RPG**.

---

## ✉️ Feedback e Contato

Se você encontrar algum bug, tiver sugestões ou quiser dar feedback sobre o sistema, sinta-se à vontade para entrar em contato:

* 📧 **E-mail:** [projettosrpg@gmail.com](mailto:projettosrpg@gmail.com)

