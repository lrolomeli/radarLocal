import { describe, expect, it } from "@jest/globals";
import {
  RANKS,
  DAILY_XP_CAP,
  rankForXp,
  nextRankForXp,
  progressForXp,
} from "../../src/services/explorerService.js";

describe("explorerService ranks", () => {
  it("expone los cuatro rangos en orden", () => {
    expect(RANKS.map((rank) => rank.key)).toEqual([
      "novato",
      "explorador",
      "gallo",
      "viejito_sabio",
    ]);
  });

  it("asigna rango según XP", () => {
    expect(rankForXp(0).key).toBe("novato");
    expect(rankForXp(149).key).toBe("novato");
    expect(rankForXp(150).key).toBe("explorador");
    expect(rankForXp(499).key).toBe("explorador");
    expect(rankForXp(500).key).toBe("gallo");
    expect(rankForXp(1499).key).toBe("gallo");
    expect(rankForXp(1500).key).toBe("viejito_sabio");
    expect(rankForXp(99999).key).toBe("viejito_sabio");
  });

  it("calcula el siguiente rango", () => {
    expect(nextRankForXp(0).key).toBe("explorador");
    expect(nextRankForXp(150).key).toBe("gallo");
    expect(nextRankForXp(500).key).toBe("viejito_sabio");
    expect(nextRankForXp(1500)).toBeNull();
  });

  it("calcula el progreso del rango", () => {
    const progress = progressForXp(75);
    expect(progress.rank.key).toBe("novato");
    expect(progress.next.key).toBe("explorador");
    expect(progress.xpToNext).toBe(75);
    expect(progress.percent).toBe(50);
    expect(DAILY_XP_CAP).toBe(100);

    const max = progressForXp(2000);
    expect(max.next).toBeNull();
    expect(max.percent).toBe(100);
  });
});
