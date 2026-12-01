import { zipSync, strToU8 } from "fflate";
import { describe, expect, it } from "vitest";
import { parseManifest, ScormValidationError, validateScormZip } from "./scorm-manifest";

describe("scorm manifest validation", () => {
  it("accepts a minimal SCORM 1.2 package", () => {
    const xml = `<?xml version="1.0"?>
      <manifest identifier="MANIFEST-1" version="1.0"
        xmlns="http://www.imsproject.org/xsd/imscp_rootv1p1p2"
        xmlns:adlcp="http://www.adlnet.org/xsd/adlcp_rootv1p2">
        <metadata><schema>ADL SCORM</schema><schemaversion>1.2</schemaversion></metadata>
        <organizations default="ORG1">
          <organization identifier="ORG1"><title>Fire safety</title></organization>
        </organizations>
        <resources>
          <resource identifier="RES1" type="webcontent" adlcp:scormtype="sco" href="index.html" />
        </resources>
      </manifest>`;
    const zip = zipSync({
      "imsmanifest.xml": strToU8(xml),
      "index.html": strToU8("<html><body>ok</body></html>"),
    });
    const result = validateScormZip(zip);
    expect(result.summary.scormVersion).toBe("1.2");
    expect(result.summary.title).toBe("Fire safety");
    expect(result.summary.moduleCount).toBe(1);
    expect(result.summary.entryHref).toBe("index.html");
  });

  it("detects SCORM 2004 from sequencing namespaces", () => {
    const xml = `<?xml version="1.0"?>
      <manifest identifier="MANIFEST-2" xmlns="http://www.imsglobal.org/xsd/imscp_v1p1"
        xmlns:adlseq="http://www.adlnet.org/xsd/adlseq_v1p3"
        xmlns:adlcp="http://www.adlnet.org/xsd/adlcp_v1p3">
        <metadata><schemaversion>CAM 1.3</schemaversion></metadata>
        <organizations><organization identifier="ORG1"><title>Missing</title></organization></organizations>
        <resources>
          <resource identifier="RES1" type="webcontent" adlcp:scormType="sco" href="launch.html" />
        </resources>
      </manifest>`;
    const summary = parseManifest(xml);
    expect(summary.scormVersion).toBe("2004");
    expect(summary.entryHref).toBe("launch.html");
  });

  it("rejects a zip without a manifest", () => {
    const zip = zipSync({ "readme.txt": strToU8("no manifest") });
    expect(() => validateScormZip(zip)).toThrow(ScormValidationError);
  });
});
