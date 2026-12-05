import { GoogleGenAI, Type } from '@google/genai';
import type { Response } from 'express';
import type { AuthedRequest } from './auth.ts';
import { db } from './db.ts';

function getGeminiClient(): GoogleGenAI {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY belum dikonfigurasi pada panel Secrets/Environment. Silakan atur kunci API terlebih dahulu untuk menggunakan fitur asisten draf AI.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function logAiUsage(userId: string, featureName: string, promptSummary: string, responseSummary: string): void {
  const id = `ail_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  db.prepare(
    `INSERT INTO ai_logs (id, user_id, feature_name, prompt_summary, response_summary, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(id, userId, featureName, promptSummary.slice(0, 400), responseSummary.slice(0, 400), new Date().toISOString());
}

export async function handleAiDraftRequest(req: AuthedRequest, res: Response): Promise<void> {
  try {
    const { action, payload } = req.body as {
      action:
        | 'draft_tp'
        | 'suggest_atp'
        | 'draft_modul_lkpd'
        | 'summarize_assessment'
        | 'draft_rapor'
        | 'check_consistency';
      payload: Record<string, unknown>;
    };

    if (!action) {
      res.status(400).json({ error: 'Parameter action AI wajib diisi.' });
      return;
    }

    const ai = getGeminiClient();
    const systemInstruction = `Anda adalah asisten perancang draf administrasi guru SD Kelas V (Fase C) di Indonesia.
ATURAN WAJIB:
1. Jangan pernah mengarang bunyi Capaian Pembelajaran (CP) resmi, nomor peraturan, undang-undang, atau tautan sumber yang tidak diberikan pengguna.
2. Jika sumber resmi belum lengkap atau belum terverifikasi, wajib tulis label "PERLU VERIFIKASI" dan sarankan guru memeriksa dokumen resmi.
3. Jangan membuat keputusan final nilai, kenaikan kelas, diagnosis klinis, atau label karakter permanen terhadap murid.
4. Seluruh keluaran berstatus DRAF untuk ditinjau, diedit, dan disetujui guru.
5. Gunakan bahasa Indonesia yang jelas, profesional, positif, faktual, dan ramah guru SD.`;

    let contents = '';
    let schema: Record<string, unknown> | undefined;

    if (action === 'draft_tp') {
      const cpText = String(payload.cpText || '');
      const subjectName = String(payload.subjectName || '');
      const element = String(payload.element || '');
      const isVerified = Boolean(payload.isVerified);
      if (!cpText.trim()) {
        res.status(400).json({ error: 'Rumusan CP sumber wajib diisi sebelum menyusun draf TP.' });
        return;
      }
      contents = `Susun 3 draf Tujuan Pembelajaran (TP) khusus target Kelas V (bagian dari Fase C) untuk mata pelajaran ${subjectName}, elemen "${element}".
Sumber CP yang diberikan guru (status verifikasi sumber: ${isVerified ? 'Sudah diperiksa guru' : 'PERLU VERIFIKASI SUMBER RESMI'}):
"${cpText}"

Pastikan setiap TP menggunakan satu kata kerja operasional yang terukur, satu fokus utama, menyertakan materi inti, prasyarat, indikator bukti ketercapaian, dan estimasi jam pelajaran yang realistis untuk anak kelas V SD.`;

      schema = {
        type: Type.OBJECT,
        properties: {
          verificationWarning: { type: Type.STRING },
          drafts: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                codeSuggestion: { type: Type.STRING },
                statement: { type: Type.STRING },
                measurableVerb: { type: Type.STRING },
                singleFocus: { type: Type.STRING },
                competency: { type: Type.STRING },
                material: { type: Type.STRING },
                prerequisite: { type: Type.STRING },
                evidenceIndicator: { type: Type.STRING },
                estimatedHours: { type: Type.INTEGER },
                semesterSuggestion: { type: Type.INTEGER },
              },
            },
          },
        },
      };
    } else if (action === 'suggest_atp') {
      const subjectName = String(payload.subjectName || '');
      const tps = Array.isArray(payload.tps) ? payload.tps : [];
      contents = `Berikan saran urutan Alur Tujuan Pembelajaran (ATP) yang logis untuk mata pelajaran ${subjectName} Kelas V berdasarkan daftar TP berikut:
${JSON.stringify(tps)}
Jelaskan alasan pengurutan berdasarkan prasyarat dan alokasi waktu tanpa mengubah bunyi TP yang diberikan guru.`;
      schema = {
        type: Type.OBJECT,
        properties: {
          rationale: { type: Type.STRING },
          orderedIds: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                tpId: { type: Type.STRING },
                recommendedOrder: { type: Type.INTEGER },
                prerequisiteNote: { type: Type.STRING },
              },
            },
          },
        },
      };
    } else if (action === 'draft_modul_lkpd') {
      const subjectName = String(payload.subjectName || '');
      const tpStatement = String(payload.tpStatement || '');
      const topic = String(payload.topic || '');
      contents = `Susun draf variasi kegiatan Pembelajaran Mendalam (prinsip Berkesadaran, Bermakna, Menggembirakan; pengalaman Memahami, Mengaplikasikan, Merefleksikan), pertanyaan pemantik, dan draf stimulus LKPD untuk siswa Kelas V SD:
Mata Pelajaran: ${subjectName}
Topik: ${topic}
TP Terpilih: "${tpStatement}"`;
      schema = {
        type: Type.OBJECT,
        properties: {
          berkesadaran: { type: Type.STRING },
          bermakna: { type: Type.STRING },
          menggembirakan: { type: Type.STRING },
          memahamiActivity: { type: Type.STRING },
          mengaplikasikanActivity: { type: Type.STRING },
          merefleksikanActivity: { type: Type.STRING },
          starterQuestions: { type: Type.ARRAY, items: { type: Type.STRING } },
          lkpdStimulus: { type: Type.STRING },
          lkpdQuestions: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
      };
    } else if (action === 'summarize_assessment') {
      const summaryStats = payload.summaryStats || {};
      const tpStatement = String(payload.tpStatement || '');
      contents = `Berdasarkan ringkasan data hasil asesmen anonim (tanpa nama pribadi murid) untuk TP "${tpStatement}":
${JSON.stringify(summaryStats)}
Buat rangkuman interpretasi awal untuk membantu guru merencanakan kelompok tindak lanjut (pembelajaran ulang, pendampingan, latihan tambahan, atau pengayaan). Jangan menetapkan ketuntasan absolut atau melabeli murid secara permanen.`;
      schema = {
        type: Type.OBJECT,
        properties: {
          strengthSummary: { type: Type.STRING },
          needsReinforcementSummary: { type: Type.STRING },
          suggestedFollowUpGroups: { type: Type.ARRAY, items: { type: Type.STRING } },
          teacherCautionNote: { type: Type.STRING },
        },
      };
    } else if (action === 'draft_rapor') {
      const subjectName = String(payload.subjectName || '');
      const evidenceSummary = String(payload.evidenceSummary || '');
      const scoreCategory = String(payload.scoreCategory || '');
      contents = `Susun draf narasi deskripsi capaian rapor yang spesifik, positif, faktual, dan konstruktif untuk mata pelajaran ${subjectName} Kelas V (tanpa menyebut nama pribadi murid, gunakan frasa "Peserta didik"):
Kategori capaian hasil validasi guru: ${scoreCategory}
Bukti ketercapaian TP yang dipilih guru: "${evidenceSummary}"
Sertakan hal yang sudah berkembang dengan baik dan saran tindak lanjut ringan yang membangun.`;
      schema = {
        type: Type.OBJECT,
        properties: {
          draftDescription: { type: Type.STRING },
          teacherReviewNote: { type: Type.STRING },
        },
      };
    } else if (action === 'check_consistency') {
      const chainData = payload.chainData || {};
      contents = `Periksa konsistensi rantai administrasi guru kelas V berikut:
${JSON.stringify(chainData)}
Identifikasi ketidaksesuaian seperti: CP belum terverifikasi, TP belum masuk ATP/Prota/Promes, Modul Ajar belum mengaitkan TP, atau Asesmen belum terhubung ke TP.`;
      schema = {
        type: Type.OBJECT,
        properties: {
          overallNote: { type: Type.STRING },
          mismatches: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                area: { type: Type.STRING },
                severity: { type: Type.STRING },
                finding: { type: Type.STRING },
                recommendation: { type: Type.STRING },
              },
            },
          },
        },
      };
    } else {
      res.status(400).json({ error: 'Jenis aksi AI tidak dikenali.' });
      return;
    }

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents,
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: schema,
      },
    });

    const rawText = (response.text || '{}').trim();
    const parsed = JSON.parse(rawText) as Record<string, unknown>;

    logAiUsage(req.user?.id || 'unknown', action, contents, rawText);

    res.json({
      status: 'Draf AI — Perlu Verifikasi Guru',
      sourceSummary: 'Berdasarkan input guru pada formulir aktif (tanpa data identitas pribadi murid).',
      result: parsed,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Gagal menghubungi layanan asisten AI.';
    res.status(500).json({ error: message });
  }
}
