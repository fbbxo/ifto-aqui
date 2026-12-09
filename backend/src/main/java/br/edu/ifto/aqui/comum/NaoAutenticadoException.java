package br.edu.ifto.aqui.comum;

/** Sessão inválida ou conta que não existe mais: responde 401 para o app pedir novo login. */
public class NaoAutenticadoException extends RuntimeException {
    public NaoAutenticadoException(String mensagem) { super(mensagem); }
}
