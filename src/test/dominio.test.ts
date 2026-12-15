import { describe, expect, it } from "vitest";

import { diasHasta, estimarDevolucion, normalizarRol, puedeInscribirse, rutaPorRol } from "@/lib/dominio";

describe("panel por rol", () => {
  it("lleva a cada rol a su panel", () => {
    expect(rutaPorRol("participante")).toBe("/participante");
    expect(rutaPorRol("tallerista")).toBe("/tallerista");
    expect(rutaPorRol("coordinacion")).toBe("/gestion");
    expect(rutaPorRol("administracion")).toBe("/gestion");
    expect(rutaPorRol(null)).toBeNull();
  });

  it("reconoce los cuatro roles aunque vengan con mayúsculas o acentos", () => {
    expect(normalizarRol("Administración")).toBe("administracion");
    expect(normalizarRol("coordinacion")).toBe("coordinacion");
    expect(normalizarRol("TALLERISTA")).toBe("tallerista");
    expect(normalizarRol("participante")).toBe("participante");
    expect(normalizarRol("invitado")).toBeNull();
  });
});

describe("inscripción", () => {
  it("solo se puede iniciar en ediciones publicadas", () => {
    expect(puedeInscribirse("Publicada")).toBe(true);
    expect(puedeInscribirse("Finalizada")).toBe(false);
    expect(puedeInscribirse("Borrador")).toBe(false);
  });

  it("cuenta los días que faltan para el inicio", () => {
    const hoy = new Date(2026, 2, 10, 15, 30);
    expect(diasHasta("2026-03-20", hoy)).toBe(10);
    expect(diasHasta("2026-03-10", hoy)).toBe(0);
    expect(diasHasta("2026-03-01", hoy)).toBe(-9);
  });
});

describe("devolución al cancelar", () => {
  const reglas = { devolucion_mas_15d_pct: 100, devolucion_7_a_15d_pct: 50, credito_7_a_15d_pct: 80 };

  it("más de 15 días antes aplica el porcentaje de devolución mayor", () => {
    expect(estimarDevolucion(100000, 16, reglas, false)).toEqual({ tipo: "devolucion", porcentaje: 100, monto: 100000 });
  });

  it("entre 7 y 15 días devuelve una parte o da crédito, a elección", () => {
    expect(estimarDevolucion(100000, 15, reglas, false)).toEqual({ tipo: "devolucion", porcentaje: 50, monto: 50000 });
    expect(estimarDevolucion(100000, 7, reglas, true)).toEqual({ tipo: "credito", porcentaje: 80, monto: 80000 });
  });

  it("con menos de 7 días no hay devolución", () => {
    expect(estimarDevolucion(100000, 6, reglas, true)).toEqual({ tipo: "ninguna", porcentaje: 0, monto: 0 });
  });
});
