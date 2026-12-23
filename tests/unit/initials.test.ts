import { describe, expect, it } from "vitest";
import { initials } from "@/lib/initials";

describe("initials", () => {
  it("lấy chữ đầu của từ đầu và từ cuối", () => {
    expect(initials("Hiếu Phan")).toBe("HP");
    expect(initials("  Đỗ Thị  Ánh ")).toBe("ĐÁ");
  });
  it("một từ hoặc email thì lấy một chữ", () => {
    expect(initials("ánh")).toBe("Á");
    expect(initials("khach@showroom.test")).toBe("K");
    expect(initials(" ")).toBe("");
  });
});
