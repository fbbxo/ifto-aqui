# IFTO Aqui (Resolve IFTO) – Campus Palmas

Plataforma web responsiva de orientação acadêmica, serviços, horários e navegação do IFTO – Campus Palmas.
Projeto de Extensão III · Tecnologia em Sistemas para Internet.

> **O que preciso fazer? Onde preciso ir? Quando preciso fazer? Como chego lá?**

## Stack

| Camada | Tecnologia |
|---|---|
| Front-end | React 19 + TypeScript + Vite, React Router, TanStack Query, Leaflet (react-leaflet), lucide-react |
| Back-end | Java 21 + Spring Boot 3.5 (Web, Data JPA/Hibernate, Security, Validation), Flyway, Apache POI, springdoc (Swagger) |
| Banco | PostgreSQL 16 (+ extensões `unaccent` e `pg_trgm` para busca em linguagem cotidiana) |
| Infra | Docker / Docker Compose, Nginx (proxy reverso do front) |

## Como rodar

### Opção 1 – Docker (tudo junto)
```bash
docker compose up --build
```
- Aplicação: http://localhost:8081
- Swagger da API: http://localhost:8081/swagger-ui.html

Só o site é exposto (porta 8081). A API e o banco ficam apenas dentro do Docker, então não há conflito
com outro programa usando 8080 ou 5432. Se a 8081 também estiver ocupada, escolha outra porta:
`WEB_PORT=9090 docker compose up --build` (no PowerShell: `$env:WEB_PORT=9090; docker compose up --build`).

### Opção 2 – Desenvolvimento local
Pré-requisitos: Java 21, Maven, Node 20+, PostgreSQL 16 com um banco `ifto_aqui` (usuário/senha `ifto`/`ifto`).

```bash
# 1) banco (exemplo)
createuser -P ifto        # senha: ifto
createdb -O ifto ifto_aqui
# 2) API (cria as tabelas e os dados de exemplo automaticamente via Flyway)
cd backend && mvn spring-boot:run
# 3) front (proxy /api -> localhost:8080)
cd frontend && npm install && npm run dev     # http://localhost:5173
```
Variáveis da API: `DB_URL`, `DB_USER`, `DB_PASSWORD`, `CORS_ORIGENS`, `PORT`.

### Login do estudante com Google (opcional)
O estudante pode usar o app sem login. Se entrar com o Google usando o e-mail **@estudante.ifto.edu.br**
(outros domínios são recusados), curso, turma, Minha grade, favoritos e preferências ficam salvos na conta
e aparecem em qualquer aparelho. Ele pode sair (apaga do aparelho) ou excluir a conta (apaga do servidor, LGPD).

Para ativar:
1. No [Google Cloud Console](https://console.cloud.google.com/), crie um projeto → **APIs e serviços → Tela de permissão OAuth** (tipo *Externo*, nome "IFTO Aqui").
2. **Credenciais → Criar credenciais → ID do cliente OAuth → Aplicativo da Web.**
   Em *Origens JavaScript autorizadas*, adicione `http://localhost:8081` (Docker) e `http://localhost:5173` (desenvolvimento) e, depois, o endereço real do site.
3. Copie `.env.exemplo` para `.env`, cole o ID em `GOOGLE_CLIENT_ID` e escreva um texto aleatório de 32+ caracteres em `APP_JWT_SEGREDO`.
4. `docker compose up -d --build` (no desenvolvimento: `GOOGLE_CLIENT_ID=... mvn spring-boot:run` e `VITE_GOOGLE_CLIENT_ID=... npm run dev`).

A API confere a assinatura do token do Google, o Client ID, a validade, o e-mail verificado e o domínio
(`ESTUDANTE_DOMINIO`). Funciona se os e-mails institucionais forem contas Google (Google Workspace).

### Área de gestão (administrativa)
Fica **separada do app do estudante**, em endereço próprio e sem link no menu:
- Login: http://localhost:8081/gestao/login (no modo de desenvolvimento: http://localhost:5173/gestao/login)
- Para mudar o endereço, altere `GESTAO` em `frontend/src/pages/admin/rotas.ts`.

### Usuários de demonstração (gestão)
| Perfil | E-mail | Senha |
|---|---|---|
| Administrador | admin@ifto.edu.br | admin123 |
| Coordenador (Téc. Informática) | coordenador@ifto.edu.br | coord123 |
| Responsável pelo setor (CORES) | cores@ifto.edu.br | setor123 |
| Gestor de conteúdo | conteudo@ifto.edu.br | conteudo123 |

## Telas

Estudante (sem login – RN20): **Início** (busca “O que você precisa resolver?”, acessos rápidos, minha próxima aula, prazos abertos, mais procurados) ·
**Como Resolvo?** (busca + categorias) · **Detalhe do procedimento** (quem pode, prazo com situação do calendário, documentos, modelo de requerimento, passo a passo com setores, onde solicitar + atendimento agora + como chegar, fundamentação, vigência/última atualização/responsável, sinalizar erro) ·
**Horários** (*Minha grade* pessoal e *Todas as turmas*, dias da semana, aulas por turno, próxima aula, em andamento, visão semanal no desktop) ·
**Mapa do Campus** (busca de locais, filtros, rota com Dijkstra, rota acessível, passo a passo, setores e aulas do local) ·
Setores e Serviços · Calendário · Avisos · Favoritos · Perfil.

Gestão (`/gestao`, com login): Painel de estatísticas · **Importar horários** (XLSX/CSV → validação → conflitos → prévia das diferenças → publicação versionada) · Versões (restaurar) · Edição do setor (RN22) · Sinalizações · Auditoria.

## Minha grade (carga horária própria)
O estudante monta a própria grade com as disciplinas que realmente cursa, inclusive de **outros períodos**
(dependência/adiantamento) e de **turnos diferentes** (ex.: matutino + noturno) — sempre dentro do **seu curso**.
Turmas de outros cursos podem ser consultadas na aba *Todas as turmas*, mas não adicionadas.

- Mostra carga horária semanal, aulas agrupadas por Manhã/Tarde/Noite e avisa **choques de horário**.
- A "Minha próxima aula" da tela inicial passa a usar a grade pessoal.
- Sem login: a grade fica salva no aparelho como `turmaId:codigoComponente` e é resolvida pela API contra a
  versão vigente do horário (`GET /api/grade-pessoal?disciplinas=6:TSI-MAT,7:TSI-POO,10:TSI-TCC`), então continua
  válida quando a coordenação publica um horário novo. A API recusa (422) disciplinas de cursos diferentes.

## Importação de horários: geral ou por curso
| Quem | Pode enviar |
|---|---|
| Administrador | **Arquivo geral** (todos os cursos) ou o arquivo de **um curso** |
| Coordenador | Somente o arquivo do **próprio curso** |

- Arquivo por curso: `turma;dia;inicio;fim;componente;professor;local`.
- Arquivo geral: a mesma coisa com a coluna **`curso`** na frente (sigla: INF, EDI, TSI, ECV). Cada curso presente
  no arquivo ganha **sua própria nova versão** (restaurável em *Versões*); cursos ausentes não são alterados.
  Conflitos de professor e sala são verificados entre todos os cursos.
- Modelos: *Baixar horário atual* (por curso) ou `GET /api/admin/horario-geral.csv` (geral, admin).
- Linha de outro curso numa importação por curso vira erro, para evitar enviar o arquivo errado.

## Rastreabilidade com o DRS

| Requisito | Onde |
|---|---|
| RF01–RF03 busca cotidiana, palavras-chave | `V3__funcao_busca.sql` (`buscar_procedimentos`: trigramas + full-text PT), `ProcedimentoService.buscar` |
| RF04–RF14, RN01, RN03 versões por nível/curso e vigência | `procedimento_versao` (+ índice único parcial), `ProcedimentoService.detalhe` |
| RF15–RF20 setores, atendimento, contatos | `SetorService`, “Aberto agora / abre às…” em `Mapeador.situacao` |
| RF24–RF29 horários e próxima aula | `HorarioService.grade/proxima` (fuso America/Araguaina) |
| RF30–RF38, RN16–RN18 importação | `LeitorPlanilha`, `ImportacaoService` (prévia, conflitos turma/professor/sala inclusive entre cursos, diff, publicação, restauração) |
| RF39–RF47 mapa e rotas | `local`, `no_rota`, `trecho_rota`; `RotaService` (Dijkstra, rota acessível) |
| RF49–RF51 calendário | `CalendarioService`, `ProcedimentoService.prazo` |
| RF52–RF57, RN19–RN22 segurança e auditoria | `SecurityConfig`, `AuditoriaService`, permissões por curso/setor |
| RF58–RF59 sinalização | `SinalizacaoService` (direciona ao setor responsável) |
| RF39 (doc. projeto) estatísticas | `pesquisa_log`, `AdminService.estatisticas` |

## Estrutura
```
backend/   Spring Boot (dominio, repositorio, servico, web, dto) + db/migration (Flyway)
frontend/  React (pages, components, api, lib, styles)
docker-compose.yml
```

## Procedimentos conforme as ODPs oficiais
Os procedimentos **segunda oportunidade de avaliação, trancamento, aproveitamento de estudos, validação de atividades
complementares, cancelamento/desligamento de matrícula, revisão de avaliação, exame de proficiência e renovação de
matrícula** seguem as ODPs oficiais (migração `V6__procedimentos_conforme_odp.sql`), com versões separadas para
Técnico e Graduação, artigos exatos e "Não localizado no regulamento" onde a norma não traz a informação:
- ODP Técnico – Res. nº 38/2013/CONSUP/IFTO (alt. Res. nº 7/2015 e nº 23/2015);
- ODP Graduação – Res. nº 24/2011/CONSUP/IFTO (alt. Res. nº 45/2012 e nº 51/2016).

As versões anteriores (de exemplo) ficam no histórico do procedimento. Os demais procedimentos continuam ilustrativos.

## Importante – dados de exemplo
`V2__seed_dados_exemplo.sql` contém dados **fictícios/ilustrativos**: nomes de servidores, salas, horários,
telefones, coordenadas do mapa e os procedimentos que não estão na lista acima precisam ser substituídos pelos dados reais
do Campus Palmas e validados junto aos setores. O mapa usa um plano local em metros (pode evoluir para
coordenadas reais/PostGIS com base no Google My Maps da equipe).

## Próximos passos sugeridos
- CRUD administrativo de procedimentos (gestor de conteúdo) e de locais/malha do mapa.
- JWT ou SSO institucional (SUAP) no lugar do HTTP Basic.
- PWA offline, notificações de prazos e de mudança de sala, QR Codes como origem da rota.
- Testes automatizados (JUnit/Testcontainers e Vitest/Playwright) e pipeline GitHub Actions.
