package br.edu.ifto.aqui.servico;

import br.edu.ifto.aqui.comum.RegraNegocioException;
import org.apache.poi.ss.usermodel.*;
import org.springframework.stereotype.Component;

import java.io.ByteArrayInputStream;
import java.nio.ByteBuffer;
import java.nio.charset.CharacterCodingException;
import java.nio.charset.CodingErrorAction;
import java.nio.charset.StandardCharsets;
import java.text.Normalizer;
import java.time.format.DateTimeFormatter;
import java.util.*;

/** Converte planilhas XLSX/CSV (RF30, RF31) em linhas com cabeçalhos normalizados. */
@Component
public class LeitorPlanilha {

    /** Colunas esperadas e seus sinônimos aceitos no cabeçalho. */
    public static final Map<String, List<String>> COLUNAS = new LinkedHashMap<>();
    /** Coluna opcional: obrigatória apenas no arquivo geral (todos os cursos). */
    public static final String COLUNA_CURSO = "curso";
    static {
        COLUNAS.put(COLUNA_CURSO, List.of("curso", "sigla", "sigla do curso", "sigla_curso"));
        COLUNAS.put("turma", List.of("turma", "classe"));
        COLUNAS.put("dia", List.of("dia", "dia_semana", "dia da semana", "diasemana"));
        COLUNAS.put("inicio", List.of("inicio", "hora_inicio", "horario_inicio", "hora inicial", "horario inicial", "entrada"));
        COLUNAS.put("fim", List.of("fim", "hora_fim", "horario_fim", "termino", "hora final", "horario final", "saida"));
        COLUNAS.put("componente", List.of("componente", "componente curricular", "componente_curricular", "disciplina", "materia"));
        COLUNAS.put("professor", List.of("professor", "docente", "professora", "professor(a)"));
        COLUNAS.put("local", List.of("local", "sala", "laboratorio", "ambiente", "sala/laboratorio"));
    }

    public record Planilha(List<String> colunasAusentes, List<Map<String, String>> linhas) {}

    public Planilha ler(String nomeArquivo, byte[] bytes) {
        String nome = nomeArquivo == null ? "" : nomeArquivo.toLowerCase();
        List<List<String>> bruto;
        if (nome.endsWith(".xlsx") || nome.endsWith(".xls")) bruto = lerExcel(bytes);
        else if (nome.endsWith(".csv") || nome.endsWith(".txt")) bruto = lerCsv(bytes);
        else throw new RegraNegocioException("Formato não suportado. Envie um arquivo .xlsx ou .csv.");

        // ignora linhas totalmente vazias e localiza o cabeçalho
        bruto = bruto.stream().filter(l -> l.stream().anyMatch(c -> c != null && !c.isBlank())).toList();
        if (bruto.isEmpty()) throw new RegraNegocioException("A planilha está vazia.");

        List<String> cab = bruto.get(0).stream().map(LeitorPlanilha::norm).toList();
        Map<String, Integer> indice = new HashMap<>();
        for (var e : COLUNAS.entrySet())
            for (int i = 0; i < cab.size(); i++)
                if (e.getValue().contains(cab.get(i))) { indice.put(e.getKey(), i); break; }
        List<String> ausentes = COLUNAS.keySet().stream()
                .filter(k -> !k.equals(COLUNA_CURSO) && !indice.containsKey(k)).toList();

        List<Map<String, String>> linhas = new ArrayList<>();
        for (int r = 1; r < bruto.size(); r++) {
            var row = bruto.get(r);
            var m = new LinkedHashMap<String, String>();
            for (var e : indice.entrySet()) {
                String v = e.getValue() < row.size() ? row.get(e.getValue()) : null;
                m.put(e.getKey(), v == null ? "" : v.trim());
            }
            linhas.add(m);
        }
        return new Planilha(ausentes, linhas);
    }

    private List<List<String>> lerExcel(byte[] bytes) {
        try (Workbook wb = WorkbookFactory.create(new ByteArrayInputStream(bytes))) {
            Sheet sh = wb.getSheetAt(0);
            DataFormatter fmt = new DataFormatter(new Locale("pt", "BR"));
            FormulaEvaluator ev = wb.getCreationHelper().createFormulaEvaluator();
            var hm = DateTimeFormatter.ofPattern("HH:mm");
            List<List<String>> out = new ArrayList<>();
            for (Row row : sh) {
                List<String> l = new ArrayList<>();
                for (int c = 0; c < Math.max(row.getLastCellNum(), 0); c++) {
                    Cell cell = row.getCell(c, Row.MissingCellPolicy.RETURN_BLANK_AS_NULL);
                    if (cell == null) { l.add(""); continue; }
                    if (cell.getCellType() == CellType.NUMERIC && DateUtil.isCellDateFormatted(cell)) {
                        l.add(cell.getLocalDateTimeCellValue().toLocalTime().format(hm));
                    } else if (cell.getCellType() == CellType.NUMERIC && cell.getNumericCellValue() > 0 && cell.getNumericCellValue() < 1) {
                        // fração do dia sem formatação de hora
                        int min = (int) Math.round(cell.getNumericCellValue() * 24 * 60);
                        l.add(String.format("%02d:%02d", min / 60, min % 60));
                    } else {
                        l.add(fmt.formatCellValue(cell, ev));
                    }
                }
                out.add(l);
            }
            return out;
        } catch (Exception e) {
            throw new RegraNegocioException("Não foi possível ler a planilha XLSX: " + e.getMessage());
        }
    }

    private List<List<String>> lerCsv(byte[] bytes) {
        String texto = decodificar(bytes);
        if (texto.startsWith("﻿")) texto = texto.substring(1);
        String primeira = texto.lines().findFirst().orElse("");
        char sep = contar(primeira, ';') >= contar(primeira, ',') ? ';' : ',';
        List<List<String>> out = new ArrayList<>();
        List<String> atual = new ArrayList<>();
        StringBuilder campo = new StringBuilder();
        boolean aspas = false;
        for (int i = 0; i < texto.length(); i++) {
            char ch = texto.charAt(i);
            if (aspas) {
                if (ch == '"' && i + 1 < texto.length() && texto.charAt(i + 1) == '"') { campo.append('"'); i++; }
                else if (ch == '"') aspas = false;
                else campo.append(ch);
            } else if (ch == '"') aspas = true;
            else if (ch == sep) { atual.add(campo.toString()); campo.setLength(0); }
            else if (ch == '\n' || ch == '\r') {
                if (ch == '\r' && i + 1 < texto.length() && texto.charAt(i + 1) == '\n') i++;
                atual.add(campo.toString()); campo.setLength(0);
                out.add(atual); atual = new ArrayList<>();
            } else campo.append(ch);
        }
        if (campo.length() > 0 || !atual.isEmpty()) { atual.add(campo.toString()); out.add(atual); }
        return out;
    }

    /** UTF-8 quando válido; caso contrário Windows-1252 (padrão do Excel em português). */
    private static String decodificar(byte[] b) {
        try {
            return StandardCharsets.UTF_8.newDecoder().onMalformedInput(CodingErrorAction.REPORT)
                    .decode(ByteBuffer.wrap(b)).toString();
        } catch (CharacterCodingException e) {
            return new String(b, java.nio.charset.Charset.forName("windows-1252"));
        }
    }

    private static int contar(String s, char c) { return (int) s.chars().filter(x -> x == c).count(); }

    /** minúsculas, sem acentos e espaços extras. */
    public static String norm(String s) {
        if (s == null) return "";
        return Normalizer.normalize(s, Normalizer.Form.NFD).replaceAll("\\p{M}", "")
                .toLowerCase(Locale.ROOT).replaceAll("\\s+", " ").trim();
    }
}
