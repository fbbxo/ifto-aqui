package br.edu.ifto.aqui.web;

import br.edu.ifto.aqui.dto.AdminDtos.NovaSinalizacao;
import br.edu.ifto.aqui.dto.AdminDtos.SinalizacaoDto;
import br.edu.ifto.aqui.dto.CalendarioDtos;
import br.edu.ifto.aqui.dto.HorarioDtos;
import br.edu.ifto.aqui.dto.MapaDtos;
import br.edu.ifto.aqui.dto.ProcedimentoDtos;
import br.edu.ifto.aqui.dto.SetorDtos;
import br.edu.ifto.aqui.servico.*;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

/** Consultas públicas (RN20) – não exigem autenticação. */
@RestController
@RequestMapping("/api")
@Tag(name = "Público")
public class PublicoController {
    private final ProcedimentoService procedimentos;
    private final SetorService setores;
    private final MapaService mapa;
    private final RotaService rotas;
    private final HorarioService horarios;
    private final CalendarioService calendario;
    private final SinalizacaoService sinalizacoes;

    public PublicoController(ProcedimentoService procedimentos, SetorService setores, MapaService mapa, RotaService rotas,
                             HorarioService horarios, CalendarioService calendario, SinalizacaoService sinalizacoes) {
        this.procedimentos = procedimentos; this.setores = setores; this.mapa = mapa; this.rotas = rotas;
        this.horarios = horarios; this.calendario = calendario; this.sinalizacoes = sinalizacoes;
    }

    // ---- Como Resolvo?
    @Operation(summary = "Pesquisa procedimentos em linguagem cotidiana (ex.: \"perdi uma prova\")")
    @GetMapping("/procedimentos/busca")
    public ProcedimentoDtos.ResultadoBusca buscar(@RequestParam(name = "q", defaultValue = "") String q) {
        return procedimentos.buscar(q);
    }

    @GetMapping("/procedimentos")
    public List<ProcedimentoDtos.Resumo> procedimentos(@RequestParam(required = false) String categoria) {
        return procedimentos.listar(categoria);
    }

    @GetMapping("/procedimentos/categorias")
    public List<ProcedimentoDtos.Categoria> categorias() { return procedimentos.categorias(); }

    @GetMapping("/procedimentos/populares")
    public List<ProcedimentoDtos.Resumo> populares() { return procedimentos.populares(); }

    @Operation(summary = "Detalhe do procedimento na versão vigente para o nível de ensino")
    @GetMapping("/procedimentos/{slug}")
    public ProcedimentoDtos.Detalhe procedimento(@PathVariable String slug, @RequestParam(required = false) String nivel) {
        return procedimentos.detalhe(slug, nivel);
    }

    // ---- Setores
    @GetMapping("/setores")
    public List<SetorDtos.Resumo> setores() { return setores.listar(); }

    @GetMapping("/setores/{sigla}")
    public SetorDtos.Detalhe setor(@PathVariable String sigla) { return setores.detalhe(sigla); }

    // ---- Mapa e rotas
    @GetMapping("/mapa")
    public MapaDtos.Mapa mapa() { return mapa.mapa(); }

    @GetMapping("/locais")
    public List<MapaDtos.Local> locais(@RequestParam(required = false) String q, @RequestParam(required = false) String tipo) {
        return mapa.buscar(q, tipo);
    }

    @GetMapping("/locais/{codigo}")
    public MapaDtos.LocalDetalhe local(@PathVariable String codigo) { return mapa.detalhe(codigo); }

    @Operation(summary = "Calcula a rota entre dois locais (Dijkstra sobre a malha do campus)")
    @GetMapping("/rotas")
    public MapaDtos.Rota rota(@RequestParam String origem, @RequestParam String destino,
                              @RequestParam(defaultValue = "false") boolean acessivel) {
        return rotas.calcular(origem, destino, acessivel);
    }

    // ---- Horários
    @GetMapping("/cursos")
    public List<HorarioDtos.Curso> cursos() { return horarios.cursos(); }

    @GetMapping("/turmas/{id}/horarios")
    public HorarioDtos.GradeTurma grade(@PathVariable Long id) { return horarios.grade(id); }

    @GetMapping("/turmas/{id}/proxima-aula")
    public ResponseEntity<HorarioDtos.ProximaAula> proxima(@PathVariable Long id) {
        var p = horarios.proxima(id);
        return p == null ? ResponseEntity.noContent().build() : ResponseEntity.ok(p);
    }

    @Operation(summary = "Grade pessoal: disciplinas escolhidas pelo estudante (formato turmaId:codigoComponente)")
    @GetMapping("/grade-pessoal")
    public HorarioDtos.GradePessoal gradePessoal(@RequestParam(name = "disciplinas", defaultValue = "") List<String> disciplinas) {
        return horarios.gradePessoal(disciplinas.stream().filter(x -> !x.isBlank()).toList());
    }

    // ---- Calendário
    @GetMapping("/calendario")
    public List<CalendarioDtos.Evento> calendario(@RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate de,
                                                  @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate ate) {
        return calendario.listar(de, ate);
    }

    @GetMapping("/avisos")
    public List<CalendarioDtos.Evento> avisos() { return calendario.avisos(); }

    // ---- Colaboração
    @Operation(summary = "Sinaliza informação incorreta ou desatualizada (RF58)")
    @PostMapping("/sinalizacoes")
    @ResponseStatus(HttpStatus.CREATED)
    public SinalizacaoDto sinalizar(@Valid @RequestBody NovaSinalizacao body) { return sinalizacoes.criar(body); }
}
