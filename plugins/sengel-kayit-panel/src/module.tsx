import { PanelPlugin } from "@grafana/data";
import { Pulse, Options } from "./Pulse";

export const plugin = new PanelPlugin<Options>(Pulse)
  .setNoPadding()
  .setPanelOptions((b) =>
    b
      .addNumberInput({
        path: "limit",
        name: "Uyarı eşiği (ms)",
        description: "p95 değerinin aşmaması beklenen süre",
        defaultValue: 300,
        settings: { min: 1, max: 5000, integer: true },
      })
      .addRadio({
        path: "mode",
        name: "Görünüm",
        defaultValue: "detail",
        settings: {
          options: [
            { value: "detail", label: "Ayrıntılı" },
            { value: "simple", label: "Sade" },
          ],
        },
      }),
  );
