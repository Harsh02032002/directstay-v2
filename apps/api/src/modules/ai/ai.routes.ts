// HTTP routes of the "ai" area, moved verbatim from apps/api/src/legacy/server.ts by
// scripts/split-legacy-server/split.cjs. Business logic is unchanged.
import type { Express } from "express";
import { GoogleGenAI } from "@google/genai";
import type { LegacyRouteContext } from "../../legacy/routeContext";

export function registerAiRoutes(app: Express, legacyCtx: LegacyRouteContext, slot: "early" | "main" = "main"): void {
  if (slot === "main") {
    // ---- moved from legacy/server.ts line 15300
  // Secure Server-side Gemini API Proxy
  app.post("/api/ai/analysis", async (req, res) => {
    const { type, data } = req.body;
    
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      // Graceful local simulation fallback if API key is missing
      return res.json({
        success: false,
        isDemo: true,
        text: `### 🤖 AI PMS Advisor (Demo Analytical Mode)
*Note: Add your **GEMINI_API_KEY** in the Settings panel to enable real-time live AI generation.*

#### Key Insights for ${type.slice(0, 1).toUpperCase() + type.slice(1)} Analysis:
* **Occupancy Velocity**: Expected weekend rate indicates peak seasonal pressure. Suite upgrades (Deluxe & Executive) are commanding top pricing indexes.
* **Flow Trajectory**: Active bookings reflect strong direct walk-in sourcing (approx 35%), which saves 18% in OTA commission tariffs.
* **Profit Margin Projection**: Net operating flow stands healthy. Food services and laundry support charges have added 12% to the invoice billing averages.
* **Consultant Directive**: Restock mineral water supplies as the inventory benchmark dips below the green tier. Align duty schedules to match planned morning departures.`
      });
    }

    try {
      const ai = new GoogleGenAI({
        apiKey: apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          }
        }
      });

      const systemPrompt = "You are an elite hospitality business analyst and Property Management System advisor for the Grand Pavilion Boutique Hotel.";
      let prompt = "";

      if (type === 'revenue') {
        prompt = `Analyse the hotel's revenue stats:\n${JSON.stringify(data)}\nProvide a professional 3-bullet analysis of our billing structure and actionable pricing advice. Wrap points neatly in Markdown.`;
      } else if (type === 'occupancy') {
        prompt = `Analyse our hotel occupancy metrics:\n${JSON.stringify(data)}\nProvide a short, concise analysis of room occupancies, high-volume categories, and cleaning cycle optimization strategies in hospitality terminology.`;
      } else if (type === 'forecast') {
        prompt = `Based on bookings trajectory:\n${JSON.stringify(data)}\nForecast occupancy for the upcoming week, identify peak OTA channels, and suggest pre-arrival guest preparations for the desk.`;
      } else if (type === 'monthly') {
        prompt = `Generate a monthly hotel performance synopsis based on matching financial records:\n${JSON.stringify(data)}\nInclude income vs expense overview, margin metrics, and tactical staff/inventory optimization advisories.`;
      } else if (type === 'expense') {
        prompt = `Analyse our categories of hotel expenses:\n${JSON.stringify(data)}\nHighlight high-expenditure areas and recommend exactly two specific cost-reduction initiatives for the manager.`;
      } else {
        prompt = `Suggest operational improvements for this hotel based on current metrics:\n${JSON.stringify(data)}`;
      }

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: prompt,
        config: {
          systemInstruction: systemPrompt,
          temperature: 0.7,
        },
      });

      return res.json({
        success: true,
        isDemo: false,
        text: response.text
      });

    } catch (err: any) {
      console.error("Gemini API Error:", err);
      return res.json({
        success: false,
        isDemo: true,
        text: `### ⚠️ AI Advisor Service Notice
An error occurred while connecting to the Gemini engines: *"${err.message}"*.

#### Fallback Local Operating Parameters:
* **Current Occupancy**: High deluxe room demand noted.
* **Procurement Alert**: Keep cleaning supply reserves topped up ahead of arrivals.
* **Credit Warning**: Outstanding guest dues require prompt reception follow-ups prior to departure checkouts.`
      });
    }
  });
  }
}
