import * as contracts from "../../src/domain/contracts/index.js";
import * as errors from "../../src/shared/errors/index.js";

describe("contracts bootstrap", () => {
  it("exposes runtime markers for phase 1 bootstrap", () => {
    expect(contracts.contractFamilyVersion).toBe("phase-1-bootstrap");
    expect(errors.OmniContextError.name).toBe("OmniContextError");
  });
});
