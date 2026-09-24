import { jest } from "@jest/globals";

const sendMail = jest.fn().mockResolvedValue({ messageId: "test" });

jest.unstable_mockModule("../../helpers/notifications.js", () => ({
  emailTransporter: { sendMail },
  getTransporter: () => ({ sendMail }),
  sendPhoneVerification: jest.fn(),
  checkPhoneVerification: jest.fn(),
  sendVerificationEmail: jest.fn(),
}));

let sendEmail;

beforeAll(async () => {
  ({ sendEmail } = await import("../../src/services/notificationService.js"));
});

describe("sendEmail", () => {
  beforeEach(() => {
    sendMail.mockClear();
    process.env.SMTP_USER = "test@example.com";
  });

  it("usa body como cuerpo del correo (evita undefined)", async () => {
    await sendEmail({
      recipient: "cliente@example.com",
      subject: "Pedido AYT-000001 confirmado",
      body: "Hola cliente, recibimos tu pedido.",
    });
    expect(sendMail).toHaveBeenCalledTimes(1);
    const mail = sendMail.mock.calls[0][0];
    expect(mail.text).toBe("Hola cliente, recibimos tu pedido.");
    expect(mail.html).toContain("Hola cliente, recibimos tu pedido.");
    expect(mail.html).not.toContain("undefined");
  });

  it("sigue aceptando text por compatibilidad", async () => {
    await sendEmail({ recipient: "cliente@example.com", subject: "s", text: "Contenido legacy" });
    expect(sendMail.mock.calls[0][0].text).toBe("Contenido legacy");
  });

  it("cae a cadena vacía cuando no hay contenido", async () => {
    await sendEmail({ recipient: "cliente@example.com", subject: "s" });
    expect(sendMail.mock.calls[0][0].text).toBe("");
    expect(sendMail.mock.calls[0][0].html).not.toContain("undefined");
  });

  it("agrega el enlace al text y al html con su etiqueta", async () => {
    await sendEmail({
      recipient: "cliente@example.com",
      subject: "Nueva solicitud de repartidor",
      body: "Alguien quiere ser repartidor.",
      link: "https://delivery.aytencargo.com/super/usuarios?view=requests",
      linkLabel: "Revisar solicitud",
    });
    const mail = sendMail.mock.calls[0][0];
    expect(mail.text).toContain("https://delivery.aytencargo.com/super/usuarios?view=requests");
    expect(mail.html).toContain(
      'href="https://delivery.aytencargo.com/super/usuarios?view=requests"'
    );
    expect(mail.html).toContain("Revisar solicitud");
  });

  it("omite el envío sin destinatario", async () => {
    const result = await sendEmail({ subject: "s", body: "x" });
    expect(result.status).toBe("skipped");
    expect(sendMail).not.toHaveBeenCalled();
  });
});
