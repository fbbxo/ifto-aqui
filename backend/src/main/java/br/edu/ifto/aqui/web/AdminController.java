package br.edu.ifto.aqui.web;

import br.edu.ifto.aqui.dto.AdminDtos.*;
import br.edu.ifto.aqui.dto.ImportacaoDtos.Previa;
import br.edu.ifto.aqui.dto.SetorDtos;
import br.edu.ifto.aqui.servico.*;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.List;

/** Funções administrativas – exigem autenticação (RN21) e são auditadas (RN19). */
@RestController
@RequestMapping("/api/admin")
@Tag(name = "Administração")
@SecurityRequirement(name = "basic")
public class AdminController {
    private final AdminService admin;
    private final ImportacaoService importacao;
    private final SinalizacaoService sinalizacoes;
    private final SetorService setores;

    public AdminController(AdminService admin, ImportacaoService importacao, SinalizacaoService sinalizacoes, SetorService setores) {
        this.admin = admin; this.importacao = importacao; this.sinalizacoes = sinalizacoes; this.setores = setores;
    }

    @GetMapping("/me")
    public Eu eu() { return admin.eu(); }

    // ---- Importação de horários (UC09-UC11)
    @PostMapping(value = "/importacoes", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public Previa enviar(@RequestParam(required = false) Long cursoId, @RequestParam("arquivo") MultipartFile arquivo) throws IOException {
        if (arquivo.isEmpty()) throw new IllegalArgumentException("Selecione um arquivo.");
        return importacao.enviar(cursoId, arquivo.getOriginalFilename(), arquivo.getBytes(), admin.usuarioAtual());
    }

    @GetMapping("/importacoes")
    public List<ImportacaoResumoDto> importacoes() { return importacao.historico(admin.usuarioAtual()); }

    @GetMapping("/importacoes/{id}")
    public Previa previa(@PathVariable Long id) { return importacao.previa(id, admin.usuarioAtual()); }

    @PostMapping("/importacoes/{id}/publicar")
    public List<VersaoDto> publicar(@PathVariable Long id) { return importacao.publicar(id, admin.usuarioAtual()); }

    @PostMapping("/importacoes/{id}/descartar")
    public ResponseEntity<Void> descartar(@PathVariable Long id) {
        importacao.descartar(id, admin.usuarioAtual());
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/cursos/{cursoId}/versoes")
    public List<VersaoDto> versoes(@PathVariable Long cursoId) { return importacao.versoes(cursoId, admin.usuarioAtual()); }

    @PostMapping("/versoes/{id}/restaurar")
    public VersaoDto restaurar(@PathVariable Long id) { return importacao.restaurar(id, admin.usuarioAtual()); }

    @GetMapping(value = "/cursos/{cursoId}/horario.csv", produces = "text/csv")
    public ResponseEntity<byte[]> exportar(@PathVariable Long cursoId) {
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"horario-curso-" + cursoId + ".csv\"")
                .contentType(new MediaType("text", "csv", java.nio.charset.StandardCharsets.UTF_8))
                .body(importacao.exportarCsv(cursoId, admin.usuarioAtual()));
    }

    @GetMapping(value = "/horario-geral.csv", produces = "text/csv")
    public ResponseEntity<byte[]> exportarGeral() {
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"horario-geral.csv\"")
                .contentType(new MediaType("text", "csv", java.nio.charset.StandardCharsets.UTF_8))
                .body(importacao.exportarCsv(null, admin.usuarioAtual()));
    }

    // ---- Setores (UC12)
    @PutMapping("/setores/{sigla}")
    public SetorDtos.Detalhe atualizarSetor(@PathVariable String sigla, @RequestBody SetorDtos.Atualizacao body) {
        return setores.atualizar(sigla, body, admin.usuarioAtual());
    }

    // ---- Sinalizações (RF59)
    @GetMapping("/sinalizacoes")
    public List<SinalizacaoDto> sinalizacoes() { return sinalizacoes.listar(admin.usuarioAtual()); }

    @PatchMapping("/sinalizacoes/{id}")
    public SinalizacaoDto status(@PathVariable Long id, @Valid @RequestBody AlterarStatus body) {
        return sinalizacoes.alterarStatus(id, body.status(), admin.usuarioAtual());
    }

    // ---- Auditoria e estatísticas (UC17)
    @GetMapping("/auditoria")
    public List<AuditoriaDto> auditoria(@RequestParam(defaultValue = "100") int limite) { return admin.auditoria(limite); }

    @GetMapping("/estatisticas")
    public Estatisticas estatisticas() { return admin.estatisticas(); }
}
