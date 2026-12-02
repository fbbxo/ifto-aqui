package br.edu.ifto.aqui.servico;

import br.edu.ifto.aqui.comum.NaoEncontradoException;
import br.edu.ifto.aqui.comum.Relogio;
import br.edu.ifto.aqui.comum.RegraNegocioException;
import br.edu.ifto.aqui.dominio.*;
import br.edu.ifto.aqui.dto.AdminDtos.ImportacaoResumoDto;
import br.edu.ifto.aqui.dto.AdminDtos.VersaoDto;
import br.edu.ifto.aqui.dto.ImportacaoDtos.*;
import br.edu.ifto.aqui.repositorio.*;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

import static br.edu.ifto.aqui.servico.LeitorPlanilha.norm;

/**
 * Importação de horários: Upload -> Validação -> Prévia -> Diferenças -> Confirmação -> Publicação (RF30-RF38).
 * A importação nunca substitui os dados imediatamente (RN16, RN17); cada publicação gera uma versão (RN18).
 */
@Service
public class ImportacaoService {
    private static final String[] DIAS = {"", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado", "Domingo"};
    private static final Pattern HORA = Pattern.compile("^(\\d{1,2})\\s*[:hH.]?\\s*(\\d{2})?\\s*(min)?$");
    private static final Set<String> COMPARTILHAVEIS = Set.of("ESPORTE", "AUDITORIO", "CONVIVENCIA");

    private final LeitorPlanilha leitor;
    private final CursoRepository cursos;
    private final TurmaRepository turmas;
    private final ComponenteRepository componentes;
    private final ProfessorRepository professores;
    private final LocalRepository locais;
    private final VersaoHorarioRepository versoes;
    private final HorarioAulaRepository aulas;
    private final ImportacaoHorarioRepository importacoes;
    private final AuditoriaService auditoria;
    private final ObjectMapper json;
    private final Relogio relogio;

    public ImportacaoService(LeitorPlanilha leitor, CursoRepository cursos, TurmaRepository turmas,
                             ComponenteRepository componentes, ProfessorRepository professores, LocalRepository locais,
                             VersaoHorarioRepository versoes, HorarioAulaRepository aulas,
                             ImportacaoHorarioRepository importacoes, AuditoriaService auditoria, ObjectMapper json,
                             Relogio relogio) {
        this.leitor = leitor; this.cursos = cursos; this.turmas = turmas; this.componentes = componentes;
        this.professores = professores; this.locais = locais; this.versoes = versoes; this.aulas = aulas;
        this.importacoes = importacoes; this.auditoria = auditoria; this.json = json; this.relogio = relogio;
    }

    // ------------------------------------------------------------------ PRÉVIA

    /**
     * Envia uma planilha para prévia.
     * @param cursoId curso da planilha, ou {@code null} para o arquivo geral (todos os cursos – somente administrador),
     *                que precisa da coluna "curso" com a sigla ou o nome de cada curso.
     */
    @Transactional
    public Previa enviar(Long cursoId, String arquivo, byte[] conteudo, Usuario usuario) {
        Curso cursoFixo = cursoId == null ? null
                : cursos.findById(cursoId).orElseThrow(() -> new NaoEncontradoException("Curso não encontrado."));
        verificarPermissao(usuario, cursoFixo);
        boolean geral = cursoFixo == null;

        var planilha = leitor.ler(arquivo, conteudo);
        List<Problema> problemas = new ArrayList<>();
        List<Linha> linhas = new ArrayList<>();
        boolean temColunaCurso = !planilha.linhas().isEmpty() && planilha.linhas().get(0).containsKey(LeitorPlanilha.COLUNA_CURSO);

        if (!planilha.colunasAusentes().isEmpty()) {
            problemas.add(new Problema(1, "ERRO", "ESTRUTURA", "Colunas obrigatórias ausentes no cabeçalho: "
                    + String.join(", ", planilha.colunasAusentes())));
        } else if (geral && !temColunaCurso) {
            problemas.add(new Problema(1, "ERRO", "ESTRUTURA",
                    "O arquivo geral precisa da coluna \"curso\" com a sigla do curso (ex.: INF, TSI) em cada linha."));
        } else {
            Map<String, Curso> cursoPorChave = new HashMap<>();
            for (var c : cursos.findAll()) { cursoPorChave.put(norm(c.getSigla()), c); cursoPorChave.put(norm(c.getNome()), c); }
            var comum = new CatalogoComum();
            Map<Long, Catalogo> catalogos = new HashMap<>();
            int n = 1;
            for (var row : planilha.linhas()) {
                n++;
                String sCurso = row.getOrDefault(LeitorPlanilha.COLUNA_CURSO, "");
                Curso cursoLinha = cursoFixo;
                if (geral) {
                    cursoLinha = sCurso.isBlank() ? null : cursoPorChave.get(norm(sCurso));
                    if (!sCurso.isBlank() && cursoLinha == null)
                        problemas.add(new Problema(n, "ERRO", "CURSO_INEXISTENTE", "Curso não cadastrado: \"" + sCurso + "\""));
                } else if (!sCurso.isBlank()) {
                    var informado = cursoPorChave.get(norm(sCurso));
                    if (informado == null || !informado.getId().equals(cursoFixo.getId()))
                        problemas.add(new Problema(n, "ERRO", "CURSO_DIVERGENTE", "A linha é do curso \"" + sCurso
                                + "\", mas a importação é do curso " + cursoFixo.getSigla() + "."));
                }
                Catalogo cat = cursoLinha == null ? null : catalogos.computeIfAbsent(cursoLinha.getId(), k -> new Catalogo(cursos.findById(k).get()));
                linhas.add(validarLinha(n, row, cursoLinha, cat, comum, geral, problemas));
            }
            if (linhas.isEmpty()) problemas.add(new Problema(1, "ERRO", "ESTRUTURA", "Nenhuma aula encontrada na planilha."));
        }

        Set<Long> cursosDoArquivo = linhas.stream().map(Linha::cursoId).filter(Objects::nonNull).collect(Collectors.toCollection(TreeSet::new));
        if (!cursosDoArquivo.isEmpty()) detectarConflitos(cursosDoArquivo, linhas, problemas);
        var diferencas = diferencas(cursosDoArquivo, linhas);
        var resumo = resumir(linhas, problemas, diferencas);
        boolean pode = resumo.erros() == 0 && resumo.conflitos() == 0 && !linhas.isEmpty() && !cursosDoArquivo.isEmpty();
        List<String> afetados = cursos.findAllById(cursosDoArquivo).stream().map(Curso::getSigla).sorted().toList();

        var imp = new ImportacaoHorario();
        imp.setCurso(cursoFixo);
        imp.setUsuario(usuario);
        imp.setArquivo(arquivo);
        imp.setConteudo(conteudo);
        imp.setStatus(pode ? "PREVIA" : "REJEITADA");
        imp.setQuantidadeRegistros(linhas.size());
        imp.setRegistros(escrever(linhas));
        importacoes.saveAndFlush(imp);

        Long idCurso = geral ? null : cursoFixo.getId();
        String nomeCurso = geral ? "Todos os cursos" : cursoFixo.getNome();
        imp.setResumo(escrever(new Previa(imp.getId(), idCurso, nomeCurso, geral, afetados, arquivo, imp.getStatus(), pode,
                resumo, problemas, diferencas, null)));
        auditoria.registrar(usuario, "IMPORTACAO_HORARIO", imp.getId(), "IMPORTAR", null,
                Map.of("arquivo", arquivo, "curso", geral ? "GERAL" : cursoFixo.getSigla(), "cursos", afetados,
                        "registros", linhas.size(), "status", imp.getStatus()));
        return new Previa(imp.getId(), idCurso, nomeCurso, geral, afetados, arquivo, imp.getStatus(), pode, resumo,
                problemas, diferencas, linhas);
    }

    @Transactional(readOnly = true)
    public Previa previa(Long id, Usuario usuario) {
        var imp = importacoes.findById(id).orElseThrow(() -> new NaoEncontradoException("Importação não encontrada."));
        verificarPermissao(usuario, imp.getCurso());
        Previa p = ler(imp.getResumo(), new TypeReference<>() {});
        List<Linha> linhas = ler(imp.getRegistros(), new TypeReference<>() {});
        return new Previa(p.importacaoId(), p.cursoId(), p.curso(), p.geral(), p.cursosAfetados(), p.arquivo(), imp.getStatus(),
                p.podePublicar() && "PREVIA".equals(imp.getStatus()), p.resumo(), p.problemas(), p.diferencas(), linhas);
    }

    /** Professores e locais: comuns a todos os cursos. */
    private class CatalogoComum {
        final Map<String, Professor> profPorNome = new HashMap<>();
        final Map<String, Local> localPorChave = new HashMap<>();

        CatalogoComum() {
            professores.findAll().forEach(p -> profPorNome.put(norm(p.getNome()), p));
            for (var l : locais.findByAtivoTrueOrderByNome()) {
                if ("BLOCO".equals(l.getTipo())) continue;
                localPorChave.putIfAbsent(norm(l.getCodigo()), l);
                localPorChave.putIfAbsent(norm(l.getNome()), l);
                l.getAliases().forEach(a -> localPorChave.putIfAbsent(norm(a), l));
                if (l.getSala() != null) localPorChave.putIfAbsent(norm(l.getSala()), l);
                if (l.getBloco() != null) localPorChave.putIfAbsent(norm(l.getNome() + " - bloco " + l.getBloco()), l);
            }
        }

        Local local(String texto) {
            String k = norm(texto);
            if (localPorChave.containsKey(k)) return localPorChave.get(k);
            // "Laboratório 12 – Bloco 08" -> tenta a parte antes do separador
            return localPorChave.get(k.split("\\s[-–—]\\s")[0].trim());
        }
    }

    /** Turmas e componentes de um curso (turmas como "1º Ano A" existem em mais de um curso). */
    private class Catalogo {
        final Map<String, Turma> turmaPorNome = new HashMap<>();
        final Map<String, ComponenteCurricular> compPorChave = new HashMap<>();

        Catalogo(Curso curso) {
            turmas.findByCursoId(curso.getId()).forEach(t -> turmaPorNome.put(norm(t.getNome()), t));
            for (var c : componentes.findByCursoId(curso.getId())) {
                compPorChave.put(norm(c.getNome()), c);
                compPorChave.put(norm(c.getCodigo()), c);
                compPorChave.put(norm(c.getCodigo().replaceFirst("^" + curso.getSigla() + "-", "")), c);
            }
        }
    }

    private Linha validarLinha(int n, Map<String, String> row, Curso curso, Catalogo cat, CatalogoComum comum,
                               boolean geral, List<Problema> problemas) {
        String turma = row.get("turma"), comp = row.get("componente"), prof = row.get("professor"), loc = row.get("local");
        String sDia = row.get("dia"), sIni = row.get("inicio"), sFim = row.get("fim");

        List<String> vazios = new ArrayList<>();
        row.forEach((k, v) -> {
            if ((v == null || v.isBlank()) && (geral || !k.equals(LeitorPlanilha.COLUNA_CURSO))) vazios.add(k);
        });
        if (!vazios.isEmpty()) problemas.add(new Problema(n, "ERRO", "CAMPO_AUSENTE", "Campos não preenchidos: " + String.join(", ", vazios)));

        Integer dia = sDia.isBlank() ? null : dia(sDia);
        if (!sDia.isBlank() && dia == null) problemas.add(new Problema(n, "ERRO", "HORARIO_INVALIDO", "Dia da semana inválido: \"" + sDia + "\""));
        LocalTime ini = sIni.isBlank() ? null : hora(sIni), fim = sFim.isBlank() ? null : hora(sFim);
        if (!sIni.isBlank() && ini == null) problemas.add(new Problema(n, "ERRO", "HORARIO_INVALIDO", "Horário inicial inválido: \"" + sIni + "\""));
        if (!sFim.isBlank() && fim == null) problemas.add(new Problema(n, "ERRO", "HORARIO_INVALIDO", "Horário final inválido: \"" + sFim + "\""));
        if (ini != null && fim != null && !fim.isAfter(ini))
            problemas.add(new Problema(n, "ERRO", "HORARIO_INVALIDO", "O horário final deve ser posterior ao inicial (" + sIni + " – " + sFim + ")."));

        Turma t = turma.isBlank() || cat == null ? null : cat.turmaPorNome.get(norm(turma));
        if (!turma.isBlank() && cat != null && t == null)
            problemas.add(new Problema(n, "ERRO", "TURMA_INEXISTENTE", "Turma não cadastrada no curso " + curso.getSigla() + ": \"" + turma + "\""));

        Local l = loc.isBlank() ? null : comum.local(loc);
        if (!loc.isBlank() && l == null) problemas.add(new Problema(n, "ERRO", "SALA_INEXISTENTE", "Sala/ambiente não cadastrado no mapa: \"" + loc + "\" (RN24)"));

        ComponenteCurricular c = comp.isBlank() || cat == null ? null : cat.compPorChave.get(norm(comp));
        if (!comp.isBlank() && cat != null && c == null) problemas.add(new Problema(n, "ALERTA", "COMPONENTE_NAO_RECONHECIDO", "Componente não reconhecido: \"" + comp + "\" – será cadastrado na publicação."));

        Professor p = prof.isBlank() ? null : comum.profPorNome.get(norm(prof));
        if (!prof.isBlank() && p == null) problemas.add(new Problema(n, "ALERTA", "PROFESSOR_NAO_CADASTRADO", "Professor não cadastrado: \"" + prof + "\" – será cadastrado na publicação."));

        return new Linha(n, curso != null ? curso.getId() : null, curso != null ? curso.getSigla() : null,
                t != null ? t.getNome() : turma, dia, ini != null ? Mapeador.hm(ini) : sIni,
                fim != null ? Mapeador.hm(fim) : sFim, c != null ? c.getNome() : comp, p != null ? p.getNome() : prof,
                l != null ? l.getCodigo() : loc, t != null ? t.getId() : null, c != null ? c.getId() : null,
                p != null ? p.getId() : null, l != null ? l.getId() : null, l != null ? l.getNome() : null);
    }

    /** RF34 / RN13-RN15 - conflitos de turma, professor e sala (inclusive com outros cursos). */
    private void detectarConflitos(Set<Long> cursosDoArquivo, List<Linha> linhas, List<Problema> problemas) {
        record Slot(int linha, String chave, int dia, LocalTime ini, LocalTime fim, String desc, boolean compartilhavel) {}
        List<Slot> turma = new ArrayList<>(), prof = new ArrayList<>(), sala = new ArrayList<>();
        Map<Long, String> tipoLocal = locais.findAll().stream().collect(Collectors.toMap(Local::getId, Local::getTipo));
        for (var l : linhas) {
            if (l.diaSemana() == null || hora(l.inicio()) == null || hora(l.fim()) == null) continue;
            var ini = hora(l.inicio()); var fim = hora(l.fim());
            String rotulo = (l.curso() != null ? l.curso() + " " : "") + l.turma() + " – " + l.componente();
            turma.add(new Slot(l.linha(), l.cursoId() + "|" + norm(l.turma()), l.diaSemana(), ini, fim, l.componente(), false));
            prof.add(new Slot(l.linha(), norm(l.professor()), l.diaSemana(), ini, fim, rotulo, false));
            if (l.localId() != null)
                sala.add(new Slot(l.linha(), l.local(), l.diaSemana(), ini, fim, rotulo,
                        COMPARTILHAVEIS.contains(tipoLocal.get(l.localId()))));
        }
        // aulas vigentes dos cursos que não estão no arquivo também ocupam professores e salas
        List<Slot> profExt = new ArrayList<>(), salaExt = new ArrayList<>();
        for (var a : aulas.findAtivasForaDosCursos(cursosDoArquivo)) {
            String d = a.getTurma().getCurso().getSigla() + " " + a.getTurma().getNome() + " – " + a.getComponente().getNome();
            profExt.add(new Slot(0, norm(a.getProfessor().getNome()), a.getDiaSemana(), a.getInicio(), a.getFim(), d, false));
            salaExt.add(new Slot(0, a.getLocal().getCodigo(), a.getDiaSemana(), a.getInicio(), a.getFim(), d,
                    COMPARTILHAVEIS.contains(a.getLocal().getTipo())));
        }
        java.util.function.BiPredicate<Slot, Slot> sobrepoe = (x, y) -> x.chave().equals(y.chave()) && x.dia() == y.dia()
                && x.ini().isBefore(y.fim()) && y.ini().isBefore(x.fim());

        for (int i = 0; i < turma.size(); i++)
            for (int j = i + 1; j < turma.size(); j++)
                if (sobrepoe.test(turma.get(i), turma.get(j)))
                    problemas.add(new Problema(turma.get(j).linha(), "CONFLITO", "CONFLITO_TURMA",
                            "Turma com duas aulas simultâneas (" + DIAS[turma.get(j).dia()] + " " + turma.get(j).ini() + "): conflita com a linha " + turma.get(i).linha() + "."));
        for (int i = 0; i < prof.size(); i++) {
            for (int j = i + 1; j < prof.size(); j++)
                if (sobrepoe.test(prof.get(i), prof.get(j)))
                    problemas.add(new Problema(prof.get(j).linha(), "CONFLITO", "CONFLITO_PROFESSOR",
                            "Professor em duas aulas ao mesmo tempo (" + DIAS[prof.get(j).dia()] + " " + prof.get(j).ini() + "): conflita com a linha " + prof.get(i).linha() + " (" + prof.get(i).desc() + ")."));
            for (var e : profExt)
                if (sobrepoe.test(prof.get(i), e))
                    problemas.add(new Problema(prof.get(i).linha(), "CONFLITO", "CONFLITO_PROFESSOR",
                            "Professor já possui aula neste horário em outro curso: " + e.desc() + "."));
        }
        Map<Integer, String> turmaDaLinha = new HashMap<>();
        linhas.forEach(l -> turmaDaLinha.put(l.linha(), l.cursoId() + "|" + norm(l.turma())));
        for (int i = 0; i < sala.size(); i++) {
            if (sala.get(i).compartilhavel()) continue;
            for (int j = i + 1; j < sala.size(); j++)
                if (sobrepoe.test(sala.get(i), sala.get(j))
                        && !turmaDaLinha.get(sala.get(i).linha()).equals(turmaDaLinha.get(sala.get(j).linha())))
                    problemas.add(new Problema(sala.get(j).linha(), "CONFLITO", "CONFLITO_SALA",
                            "Sala utilizada simultaneamente por duas turmas (" + DIAS[sala.get(j).dia()] + " " + sala.get(j).ini() + "): conflita com a linha " + sala.get(i).linha() + "."));
            for (var e : salaExt)
                if (sobrepoe.test(sala.get(i), e))
                    problemas.add(new Problema(sala.get(i).linha(), "CONFLITO", "CONFLITO_SALA",
                            "Sala já ocupada neste horário por outro curso: " + e.desc() + "."));
        }
    }

    /** RF35 / HU11 - diferenças entre o horário vigente de cada curso do arquivo e a nova planilha. */
    private List<Diferenca> diferencas(Set<Long> cursosDoArquivo, List<Linha> linhas) {
        Map<String, HorarioAula> antes = new LinkedHashMap<>();
        for (Long cursoId : cursosDoArquivo)
            versoes.findByCursoIdAndAtivaTrue(cursoId).ifPresent(v -> aulas.findByVersao(v.getId()).forEach(a ->
                    antes.put(chave(cursoId, a.getTurma().getNome(), a.getDiaSemana(), Mapeador.hm(a.getInicio())), a)));
        List<Diferenca> out = new ArrayList<>();
        Set<String> vistos = new HashSet<>();
        for (var l : linhas) {
            if (l.diaSemana() == null || l.cursoId() == null) continue;
            String k = chave(l.cursoId(), l.turma(), l.diaSemana(), l.inicio());
            vistos.add(k);
            String depois = l.componente() + " · " + l.professor() + " · " + (l.localNome() != null ? l.localNome() : l.local()) + " · até " + l.fim();
            var a = antes.get(k);
            if (a == null) {
                out.add(new Diferenca("NOVO", l.curso(), l.turma(), l.diaSemana(), l.inicio(), null, depois, List.of()));
                continue;
            }
            List<String> campos = new ArrayList<>();
            if (!norm(a.getComponente().getNome()).equals(norm(l.componente()))) campos.add("componente");
            if (!norm(a.getProfessor().getNome()).equals(norm(l.professor()))) campos.add("professor");
            if (!a.getLocal().getCodigo().equals(l.local())) campos.add("sala");
            if (!Mapeador.hm(a.getFim()).equals(l.fim())) campos.add("horario");
            out.add(new Diferenca(campos.isEmpty() ? "SEM_ALTERACAO" : "MODIFICADO", l.curso(), l.turma(), l.diaSemana(),
                    l.inicio(), campos.isEmpty() ? null : descrever(a), depois, campos));
        }
        antes.forEach((k, a) -> {
            if (!vistos.contains(k))
                out.add(new Diferenca("REMOVIDO", a.getTurma().getCurso().getSigla(), a.getTurma().getNome(), a.getDiaSemana(),
                        Mapeador.hm(a.getInicio()), descrever(a), null, List.of()));
        });
        return out;
    }

    private static String descrever(HorarioAula a) {
        return a.getComponente().getNome() + " · " + a.getProfessor().getNome() + " · " + a.getLocal().getNome() + " · até " + Mapeador.hm(a.getFim());
    }

    private static String chave(Long cursoId, String turma, int dia, String inicio) { return cursoId + "|" + norm(turma) + "|" + dia + "|" + inicio; }

    private Resumo resumir(List<Linha> linhas, List<Problema> problemas, List<Diferenca> difs) {
        java.util.function.Function<String, Integer> nd = t -> (int) difs.stream().filter(d -> d.tipo().equals(t)).count();
        java.util.function.Function<String, Integer> nc = c -> (int) difs.stream().filter(d -> d.campos().contains(c)).count();
        int novosComp = (int) linhas.stream().filter(l -> l.componenteId() == null && !l.componente().isBlank()).map(l -> norm(l.componente())).distinct().count();
        int novosProf = (int) linhas.stream().filter(l -> l.professorId() == null && !l.professor().isBlank()).map(l -> norm(l.professor())).distinct().count();
        return new Resumo(linhas.size(), nd.apply("SEM_ALTERACAO"), nd.apply("NOVO"), nd.apply("MODIFICADO"), nd.apply("REMOVIDO"),
                nc.apply("horario"), nc.apply("sala"), nc.apply("professor"), novosComp, novosProf,
                (int) problemas.stream().filter(p -> p.nivel().equals("ERRO")).count(),
                (int) problemas.stream().filter(p -> p.nivel().equals("ALERTA")).count(),
                (int) problemas.stream().filter(p -> p.nivel().equals("CONFLITO")).count());
    }

    // ------------------------------------------------------------------ PUBLICAÇÃO

    /**
     * RF36 / UC11 - publica somente após confirmação. Cada curso presente no arquivo recebe uma nova versão
     * (no arquivo geral, vários cursos de uma vez); cursos ausentes no arquivo não são alterados.
     */
    @Transactional
    public List<VersaoDto> publicar(Long importacaoId, Usuario usuario) {
        var imp = importacoes.findById(importacaoId).orElseThrow(() -> new NaoEncontradoException("Importação não encontrada."));
        verificarPermissao(usuario, imp.getCurso());
        if (!"PREVIA".equals(imp.getStatus()))
            throw new RegraNegocioException("Esta importação não pode ser publicada (situação: " + imp.getStatus() + ").");
        List<Linha> linhas = ler(imp.getRegistros(), new TypeReference<>() {});
        Map<Long, List<Linha>> porCurso = linhas.stream()
                .collect(Collectors.groupingBy(Linha::cursoId, TreeMap::new, Collectors.toList()));

        Map<String, Professor> novosProf = new HashMap<>(); // professores são compartilhados entre cursos
        List<VersaoDto> publicadas = new ArrayList<>();
        for (var e : porCurso.entrySet()) {
            Curso curso = cursos.findById(e.getKey()).orElseThrow();
            List<Linha> doCurso = e.getValue();
            Map<String, ComponenteCurricular> novosComp = new HashMap<>();
            int profAntes = novosProf.size();

            var anterior = versoes.findByCursoIdAndAtivaTrue(curso.getId());
            anterior.ifPresent(v -> { v.setAtiva(false); v.setVigenciaFim(relogio.hoje()); versoes.saveAndFlush(v); });
            var nova = new VersaoHorario();
            nova.setCurso(curso);
            nova.setImportacao(imp);
            nova.setNumero(versoes.maxNumero(curso.getId()) + 1);
            nova.setVigenciaInicio(relogio.hoje());
            nova.setAtiva(true);
            versoes.saveAndFlush(nova);

            for (var l : doCurso) {
                var a = new HorarioAula();
                a.setVersao(nova);
                a.setTurma(turmas.getReferenceById(l.turmaId()));
                a.setLocal(locais.getReferenceById(l.localId()));
                a.setDiaSemana(l.diaSemana().shortValue());
                a.setInicio(LocalTime.parse(l.inicio()));
                a.setFim(LocalTime.parse(l.fim()));
                a.setProfessor(l.professorId() != null ? professores.getReferenceById(l.professorId())
                        : novosProf.computeIfAbsent(norm(l.professor()), k -> {
                            var p = new Professor(); p.setNome(l.professor().trim()); return professores.save(p);
                        }));
                a.setComponente(l.componenteId() != null ? componentes.getReferenceById(l.componenteId())
                        : novosComp.computeIfAbsent(norm(l.componente()), k -> {
                            var c = new ComponenteCurricular();
                            c.setCurso(curso); c.setNome(l.componente().trim());
                            c.setCodigo(curso.getSigla() + "-" + sigla(l.componente()) + "-" + (novosComp.size() + 1));
                            return componentes.save(c);
                        }));
                aulas.save(a);
            }
            auditoria.registrar(usuario, "VERSAO_HORARIO", nova.getId(), "PUBLICAR",
                    anterior.map(v -> Map.of("curso", curso.getSigla(), "versaoAtiva", v.getNumero())).orElse(null),
                    Map.of("curso", curso.getSigla(), "versaoAtiva", nova.getNumero(), "importacao", imp.getId(),
                            "aulas", doCurso.size(), "novosProfessores", novosProf.size() - profAntes,
                            "novosComponentes", novosComp.size()));
            publicadas.add(versaoDto(nova, doCurso.size()));
        }
        imp.setStatus("PUBLICADA");
        return publicadas;
    }

    @Transactional
    public void descartar(Long importacaoId, Usuario usuario) {
        var imp = importacoes.findById(importacaoId).orElseThrow(() -> new NaoEncontradoException("Importação não encontrada."));
        verificarPermissao(usuario, imp.getCurso());
        if (!"PREVIA".equals(imp.getStatus())) throw new RegraNegocioException("Somente prévias podem ser descartadas.");
        imp.setStatus("DESCARTADA");
        auditoria.registrar(usuario, "IMPORTACAO_HORARIO", imp.getId(), "ALTERAR", Map.of("status", "PREVIA"), Map.of("status", "DESCARTADA"));
    }

    /** RF38 - restaura uma versão anterior do horário. */
    @Transactional
    public VersaoDto restaurar(Long versaoId, Usuario usuario) {
        var alvo = versoes.findById(versaoId).orElseThrow(() -> new NaoEncontradoException("Versão não encontrada."));
        verificarPermissao(usuario, alvo.getCurso());
        if (alvo.isAtiva()) throw new RegraNegocioException("Esta versão já está ativa.");
        var atual = versoes.findByCursoIdAndAtivaTrue(alvo.getCurso().getId());
        atual.ifPresent(v -> { v.setAtiva(false); v.setVigenciaFim(relogio.hoje()); versoes.saveAndFlush(v); });
        alvo.setAtiva(true);
        alvo.setVigenciaFim(null);
        versoes.saveAndFlush(alvo);
        auditoria.registrar(usuario, "VERSAO_HORARIO", alvo.getId(), "RESTAURAR",
                atual.map(v -> Map.of("versaoAtiva", v.getNumero())).orElse(null), Map.of("versaoAtiva", alvo.getNumero()));
        return versaoDto(alvo, aulas.countByVersaoId(alvo.getId()));
    }

    @Transactional(readOnly = true)
    public List<VersaoDto> versoes(Long cursoId, Usuario usuario) {
        Curso curso = cursos.findById(cursoId).orElseThrow(() -> new NaoEncontradoException("Curso não encontrado."));
        verificarPermissao(usuario, curso);
        return versoes.findByCursoIdOrderByNumeroDesc(cursoId).stream()
                .map(v -> versaoDto(v, aulas.countByVersaoId(v.getId()))).toList();
    }

    @Transactional(readOnly = true)
    public List<ImportacaoResumoDto> historico(Usuario usuario) {
        return importacoes.findRecentes().stream()
                .filter(i -> podeGerir(usuario, i.getCurso()))
                .map(i -> new ImportacaoResumoDto(i.getId(), i.getCurso() != null ? i.getCurso().getNome() : "Todos os cursos (geral)", i.getUsuario().getNome(), i.getArquivo(),
                        i.getStatus(), i.getQuantidadeRegistros(), i.getDataImportacao())).toList();
    }

    /**
     * Exporta o horário vigente no mesmo formato aceito pela importação (serve de modelo).
     * Com {@code cursoId} nulo, exporta todos os cursos com a coluna "curso" (arquivo geral – administrador).
     */
    @Transactional(readOnly = true)
    public byte[] exportarCsv(Long cursoId, Usuario usuario) {
        Curso curso = cursoId == null ? null
                : cursos.findById(cursoId).orElseThrow(() -> new NaoEncontradoException("Curso não encontrado."));
        verificarPermissao(usuario, curso);
        var sb = new StringBuilder("\uFEFF" + (curso == null ? "curso;" : "") + "turma;dia;inicio;fim;componente;professor;local\n");
        List<HorarioAula> lista = curso == null ? aulas.findTodasAtivas()
                : versoes.findByCursoIdAndAtivaTrue(cursoId).map(v -> aulas.findByVersao(v.getId())).orElse(List.of());
        for (var a : lista) {
            if (curso == null) sb.append(a.getTurma().getCurso().getSigla()).append(';');
            sb.append(String.join(";", a.getTurma().getNome(), DIAS[a.getDiaSemana()], Mapeador.hm(a.getInicio()),
                    Mapeador.hm(a.getFim()), a.getComponente().getNome(), a.getProfessor().getNome(), a.getLocal().getNome())).append('\n');
        }
        return sb.toString().getBytes(StandardCharsets.UTF_8);
    }

    private VersaoDto versaoDto(VersaoHorario v, long qtd) {
        return new VersaoDto(v.getId(), v.getNumero(), v.getVigenciaInicio(), v.getVigenciaFim(), v.isAtiva(), qtd,
                v.getImportacao() != null ? v.getImportacao().getId() : null,
                v.getImportacao() != null ? v.getImportacao().getArquivo() : "Carga inicial", v.getCriadoEm());
    }

    // ------------------------------------------------------------------ utilidades

    /** Admin: arquivo geral (c == null) e qualquer curso. Coordenador: somente os próprios cursos. */
    private boolean podeGerir(Usuario u, Curso c) {
        if (u.isAdmin()) return true;
        if (c == null) return false;
        return "COORDENADOR".equals(u.getPerfil().getNome()) && u.getCursos().stream().anyMatch(x -> x.getId().equals(c.getId()));
    }

    private void verificarPermissao(Usuario u, Curso c) {
        if (!podeGerir(u, c)) throw new AccessDeniedException(c == null
                ? "Somente administradores podem enviar ou consultar o arquivo geral de horários."
                : "Você não é coordenador do curso " + c.getNome() + ".");
    }

    static Integer dia(String s) {
        String n = norm(s);
        if (n.matches("[1-7]")) return Integer.parseInt(n);
        if (n.length() < 3) return null;
        return switch (n.substring(0, 3)) {
            case "seg" -> 1; case "ter" -> 2; case "qua" -> 3; case "qui" -> 4; case "sex" -> 5; case "sab" -> 6; case "dom" -> 7;
            default -> null;
        };
    }

    static LocalTime hora(String s) {
        if (s == null) return null;
        var m = HORA.matcher(s.trim());
        if (!m.matches()) {
            try { return LocalTime.parse(s.trim(), DateTimeFormatter.ofPattern("H:mm[:ss]")); } catch (Exception e) { return null; }
        }
        int h = Integer.parseInt(m.group(1)), min = m.group(2) == null ? 0 : Integer.parseInt(m.group(2));
        if (h > 23 || min > 59) return null;
        return LocalTime.of(h, min);
    }

    private static String sigla(String nome) {
        return Arrays.stream(norm(nome).toUpperCase().split("[^A-Z0-9]+")).filter(w -> w.length() > 2)
                .map(w -> w.substring(0, Math.min(3, w.length()))).collect(Collectors.joining()).replaceAll("^$", "COMP");
    }

    private String escrever(Object o) {
        try { return json.writeValueAsString(o); } catch (Exception e) { throw new IllegalStateException(e); }
    }

    private <T> T ler(String s, TypeReference<T> tipo) {
        try { return json.readValue(s, tipo); } catch (Exception e) { throw new IllegalStateException(e); }
    }
}
