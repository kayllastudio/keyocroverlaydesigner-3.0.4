import { useEffect, useMemo, useState } from "react";
import {
  Check,
  Copy,
  Download,
  Eye,
  EyeOff,
  KeyRound,
  RotateCcw,
  Share2,
  ShieldCheck,
  Smartphone,
} from "lucide-react";
import type { AppLang } from "../types";
import {
  DEFAULT_LICENSE_SECRET,
  LICENSE_PLAN_OPTIONS,
  generateLicenseKeyAsync,
  generateLicenseKeySync,
  normalizeMachineIdInput,
  verifyLicenseKeySync,
  type GeneratedLicenseResult,
  type LicensePlanId,
} from "../lib/licenseKeygen";
import { PWAInstallButton } from "./PWAInstallButton";

interface LicenseGeneratorPanelProps {
  lang: AppLang;
  showInstallButton?: boolean;
}

export function LicenseGeneratorPanel({
  lang,
  showInstallButton = true,
}: LicenseGeneratorPanelProps) {
  const isId = lang === "id";
  const [machineId, setMachineId] = useState("ANY");
  const [planId, setPlanId] = useState<LicensePlanId>("lifetime");
  const [secret, setSecret] = useState(DEFAULT_LICENSE_SECRET);
  const [showSecret, setShowSecret] = useState(false);
  const [generated, setGenerated] = useState<GeneratedLicenseResult>(() =>
    generateLicenseKeySync({
      machineId: "ANY",
      planId: "lifetime",
      secret: DEFAULT_LICENSE_SECRET,
    })
  );
  const [copied, setCopied] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string>("");

  const canShare =
    typeof navigator !== "undefined" && typeof navigator.share === "function";

  // Keep preview key synced cleanly when plan changes
  useEffect(() => {
    let active = true;
    const targetMachine = normalizeMachineIdInput(machineId);
    generateLicenseKeyAsync({
      machineId: targetMachine,
      planId,
      secret,
    }).then((result) => {
      if (active) setGenerated(result);
    });
    return () => {
      active = false;
    };
  }, [planId]); // eslint-disable-line react-hooks/exhaustive-deps

  const verification = useMemo(
    () => verifyLicenseKeySync(generated.key, generated.machineId, secret),
    [generated.key, generated.machineId, secret]
  );

  const handleGenerate = async () => {
    const normalized = normalizeMachineIdInput(machineId);
    setMachineId(normalized);
    const result = await generateLicenseKeyAsync({
      machineId: normalized,
      planId,
      secret,
    });
    setGenerated(result);

    try {
      await navigator.clipboard.writeText(result.key);
      setCopied(true);
      setStatusMessage(
        isId
          ? "License Key dibuat dan disalin ke clipboard."
          : "License Key generated and copied to clipboard."
      );
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setStatusMessage(
        isId
          ? "License Key berhasil dibuat (siap disalin)."
          : "License Key generated successfully."
      );
    }
  };

  const handleCopy = async () => {
    if (!generated.key) return;
    try {
      await navigator.clipboard.writeText(generated.key);
      setCopied(true);
      setStatusMessage(
        isId ? "License Key disalin ke clipboard." : "License Key copied."
      );
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setStatusMessage(
        isId ? "Pilih teks kunci secara manual untuk menyalin." : "Select key text to copy."
      );
    }
  };

  const handleShare = async () => {
    if (!canShare || !generated.key) return;
    try {
      await navigator.share({
        title: "KeyScoreOCR Pro License Key",
        text: `KeyScoreOCR Pro (${generated.planLabel})\nMachine ID: ${generated.machineId}\nLicense Key: ${generated.key}`,
      });
    } catch {
      // User cancelled share sheet
    }
  };

  const handleDownloadTxt = () => {
    if (!generated.key) return;
    const expiryInfo =
      generated.expiresAt > 0
        ? new Date(generated.expiresAt).toLocaleString(isId ? "id-ID" : "en-US")
        : isId
        ? "Permanen (Seumur Hidup)"
        : "Permanent (Lifetime)";
    const content = [
      "KeyScoreOCR Pro - Activation License",
      "====================================",
      `Plan       : ${generated.planLabel}`,
      `Machine ID : ${generated.machineId}`,
      `Expires    : ${expiryInfo}`,
      `LicenseKey : ${generated.key}`,
      "",
    ].join("\r\n");

    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `License-${generated.planId}-${generated.machineId}.txt`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setStatusMessage(
      isId
        ? `File License-${generated.planId}-${generated.machineId}.txt diunduh.`
        : `Downloaded License-${generated.planId}-${generated.machineId}.txt.`
    );
  };

  const expiryDisplay =
    generated.expiresAt > 0
      ? new Date(generated.expiresAt).toLocaleString(isId ? "id-ID" : "en-US", {
          day: "2-digit",
          month: "short",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        })
      : isId
      ? "Permanen (Seumur Hidup)"
      : "Permanent (Lifetime)";

  return (
    <div className="mx-auto max-w-2xl p-3 sm:p-5 space-y-4">
      <section className="skin-panel rounded-xl border border-zinc-300 dark:border-zinc-800 p-4 sm:p-5 space-y-4">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-zinc-300 dark:border-zinc-800 pb-3.5">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-zinc-400 shrink-0" />
              <h1 className="text-sm sm:text-base font-bold text-zinc-900 dark:text-white">
                {isId
                  ? "License Key Generator (Offline & Mobile)"
                  : "License Key Generator (Offline & Mobile)"}
              </h1>
            </div>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
              {isId
                ? "Buat License Key resmi untuk Trial 7 Hari, Bulanan, Tahunan, dan Lifetime langsung dari HP Android atau Desktop."
                : "Generate official 7-Day Trial, Monthly, Yearly, and Lifetime license keys directly from Android or Desktop."}
            </p>
          </div>
          {showInstallButton && <PWAInstallButton lang={lang} />}
        </div>

        {/* Machine ID Input */}
        <div className="space-y-1.5">
          <label
            htmlFor="keygen-machine-id"
            className="block text-[11px] font-semibold text-zinc-700 dark:text-zinc-200"
          >
            {isId
              ? "Machine ID Perangkat (atau ANY untuk universal)"
              : "Target Machine ID (or ANY for universal)"}
          </label>
          <div className="flex items-center gap-2">
            <input
              id="keygen-machine-id"
              type="text"
              value={machineId}
              onChange={(e) => setMachineId(e.target.value.toUpperCase())}
              placeholder={isId ? "ANY atau KSOCR-XXXX-XXXX" : "ANY or KSOCR-XXXX-XXXX"}
              className="flex-1 min-w-0 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 font-mono text-xs text-zinc-900 dark:text-white focus:border-zinc-400 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setMachineId("ANY")}
              className="rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-100 dark:bg-zinc-800 px-3 py-2 text-[11px] font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-zinc-200 dark:hover:bg-zinc-700 whitespace-nowrap shrink-0"
            >
              Set ANY
            </button>
          </div>
        </div>

        {/* Plan Selector */}
        <div className="space-y-1.5">
          <span className="block text-[11px] font-semibold text-zinc-700 dark:text-zinc-200">
            {isId ? "Pilih Paket Lisensi" : "Select License Plan"}
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {LICENSE_PLAN_OPTIONS.map((plan) => {
              const selected = plan.id === planId;
              return (
                <button
                  key={plan.id}
                  type="button"
                  data-testid={`plan-${plan.id}`}
                  aria-pressed={selected}
                  onClick={() => setPlanId(plan.id)}
                  className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2.5 text-left transition-colors ${
                    selected
                      ? "border-zinc-300 bg-zinc-500/15 text-zinc-900 dark:text-white"
                      : "border-zinc-300 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-950/60 text-zinc-700 dark:text-zinc-300 hover:border-zinc-400 dark:hover:border-zinc-700"
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-[11px] sm:text-xs font-semibold truncate">
                      {isId ? plan.labelId : plan.label}
                    </div>
                    <div className="text-[10px] text-zinc-500 dark:text-zinc-400">
                      {plan.days > 0
                        ? isId
                          ? `Masa aktif ${plan.days} hari`
                          : `Valid for ${plan.days} days`
                        : isId
                        ? "Aktif permanen tanpa batas waktu"
                        : "Permanent lifetime activation"}
                    </div>
                  </div>
                  <span
                    className={`rounded-md px-2 py-0.5 font-mono text-[10px] font-bold shrink-0 ${
                      selected
                        ? "bg-zinc-100 text-zinc-950"
                        : "bg-zinc-200 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300"
                    }`}
                  >
                    {plan.badge}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Signing Secret */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="keygen-secret"
              className="text-[11px] font-semibold text-zinc-700 dark:text-zinc-200"
            >
              {isId ? "Signing Secret" : "Signing Secret"}
            </label>
            {secret !== DEFAULT_LICENSE_SECRET && (
              <button
                type="button"
                onClick={() => setSecret(DEFAULT_LICENSE_SECRET)}
                className="inline-flex items-center gap-1 text-[10px] font-medium text-zinc-300 hover:underline"
              >
                <RotateCcw className="h-3 w-3" />
                <span>{isId ? "Reset Default" : "Reset Default"}</span>
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <input
              id="keygen-secret"
              type={showSecret ? "text" : "password"}
              value={secret}
              onChange={(e) => setSecret(e.target.value)}
              className="flex-1 min-w-0 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-1.5 font-mono text-[11px] text-zinc-700 dark:text-zinc-300 focus:border-zinc-400 focus:outline-none"
            />
            <button
              type="button"
              aria-label={showSecret ? "Hide secret" : "Show secret"}
              onClick={() => setShowSecret((v) => !v)}
              className="rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-100 dark:bg-zinc-800 p-2 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200 dark:hover:bg-zinc-700"
            >
              {showSecret ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>

        {/* Generate CTA */}
        <button
          type="button"
          data-testid="generate-license-btn"
          onClick={handleGenerate}
          className="w-full rounded-lg bg-zinc-100 py-2.5 px-4 text-xs font-bold text-zinc-950 hover:bg-white active:scale-[0.99] transition-all"
        >
          {isId ? "Generate License Key" : "Generate License Key"}
        </button>

        {/* Output Section */}
        <div className="rounded-xl border border-zinc-300 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/90 p-3 sm:p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-zinc-700 dark:text-zinc-200">
              {isId ? "Activation License Key" : "Activation License Key"}
            </span>
            <span
              data-testid="license-verify-badge"
              className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                verification.valid
                  ? "bg-zinc-500/15 text-zinc-800 dark:text-zinc-200"
                  : "border border-zinc-500/50 bg-zinc-800 text-zinc-100"
              }`}
            >
              <ShieldCheck className="h-3 w-3" />
              <span>
                {verification.valid
                  ? isId
                    ? "Valid & Terverifikasi"
                    : "Valid Signature"
                  : verification.reason || "Invalid"}
              </span>
            </span>
          </div>

          <textarea
            readOnly
            rows={2}
            aria-label="Generated License Key"
            data-testid="generated-license-output"
            value={generated.key}
            onFocus={(e) => e.target.select()}
            className="w-full resize-none break-all rounded-lg border border-zinc-300 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 py-2 font-mono text-[11px] sm:text-xs font-bold leading-relaxed text-zinc-900 dark:text-zinc-100 select-all focus:outline-none"
          />

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex flex-1 sm:flex-none items-center justify-center gap-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-3 py-1.5 text-[11px] font-semibold text-zinc-700 dark:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-700"
            >
              {copied ? <Check className="h-3 w-3 text-zinc-200" /> : <Copy className="h-3 w-3" />}
              <span>{copied ? (isId ? "Tersalin" : "Copied") : isId ? "Salin Key" : "Copy Key"}</span>
            </button>

            {canShare && (
              <button
                type="button"
                onClick={handleShare}
                className="inline-flex flex-1 sm:flex-none items-center justify-center gap-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-3 py-1.5 text-[11px] font-semibold text-zinc-700 dark:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-700"
              >
                <Share2 className="h-3 w-3" />
                <span>{isId ? "Bagikan" : "Share"}</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleDownloadTxt}
              className="inline-flex flex-1 sm:flex-none items-center justify-center gap-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-3 py-1.5 text-[11px] font-semibold text-zinc-700 dark:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-700"
            >
              <Download className="h-3 w-3" />
              <span>{isId ? "Simpan .txt" : "Save .txt"}</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[10px] text-zinc-500 dark:text-zinc-400">
            <span>
              {isId ? "Target Machine:" : "Target Machine:"}{" "}
              <strong className="font-mono text-zinc-700 dark:text-zinc-200">
                {generated.machineId}
              </strong>
            </span>
            <span>
              {isId ? "Masa Berlaku:" : "Expires:"}{" "}
              <strong className="text-zinc-700 dark:text-zinc-200">{expiryDisplay}</strong>
            </span>
          </div>

          {statusMessage && (
            <p className="text-[11px] font-medium text-zinc-700 dark:text-zinc-300">
              {statusMessage}
            </p>
          )}
        </div>

        {/* Native Android APK note */}
        <div className="flex items-start gap-2.5 rounded-lg border border-zinc-300 dark:border-zinc-800/80 bg-zinc-50/70 dark:bg-zinc-900/50 p-3 text-[10.5px] text-zinc-600 dark:text-zinc-400">
          <Smartphone className="h-3.5 w-3.5 text-zinc-400 shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            {isId
              ? "Kompatibel 100% dengan aplikasi desktop KeyScoreOCR Pro Windows. Tersedia juga proyek native Android APK di folder android-license-generator dan skrip build-android-license-generator.bat."
              : "100% compatible with KeyScoreOCR Pro Windows desktop activation. Native Android APK project is also included in android-license-generator/ with build-android-license-generator.bat."}
          </p>
        </div>
      </section>
    </div>
  );
}
