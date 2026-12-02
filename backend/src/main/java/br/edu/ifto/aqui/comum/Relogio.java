package br.edu.ifto.aqui.comum;

import org.springframework.stereotype.Component;

import java.time.*;

/** Fonte única de data/hora no fuso de Palmas-TO. */
@Component
public class Relogio {
    public static final ZoneId FUSO = ZoneId.of("America/Araguaina");
    private final Clock clock = Clock.system(FUSO);

    public LocalDateTime agora() { return LocalDateTime.now(clock); }
    public LocalDate hoje() { return LocalDate.now(clock); }
}
