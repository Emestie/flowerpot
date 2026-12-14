import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { WhatsNewBanner } from "../components/banners/WhatsNewBanner";
import Version from "../helpers/Version";
import { useAppStore } from "../zustand/app";

beforeEach(() => {
    // the renderer normally gets these from vite; the tests have to set them
    vi.stubEnv("VITE_APP_VERSION", "1.0.2");
    vi.stubEnv("VITE_APP_BUILD_TIME", "2026-12-14T09:06");

    useAppStore.setState({ locale: "en", showWhatsNew: true });
});

afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
});

describe("WhatsNewBanner", () => {
    it("renders nothing when the version has not changed", () => {
        useAppStore.setState({ showWhatsNew: false });

        render(<WhatsNewBanner />);

        expect(screen.queryByText(/has been updated/i)).toBeNull();
    });

    it("shows the build timestamp next to the version, as it did before 1.0.0", () => {
        render(<WhatsNewBanner />);

        const banner = screen.getByText(/has been updated/i).closest(".whatsnew-body");

        expect(banner?.textContent).toContain(Version.number);
        expect(document.querySelector(".whatsnew-build-time")?.textContent).toBe("(2026-12-14T09:06)");
    });

    it("keeps the plant name between the version and the timestamp", () => {
        vi.stubEnv("VITE_APP_VERSION", "1.0.0");

        render(<WhatsNewBanner />);

        const text = document.querySelector(".whatsnew-body")?.textContent ?? "";

        expect(text).toContain("1.0.0");
        expect(text).toContain("Aglaonema");
        expect(text).toContain("(2026-12-14T09:06)");
    });
});
