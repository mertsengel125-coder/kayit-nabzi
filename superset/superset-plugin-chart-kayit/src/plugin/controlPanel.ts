import type { ControlPanelConfig } from "@superset-ui/chart-controls";
const config: ControlPanelConfig = {
  controlPanelSections: [
    {
      label: "Kayıt Nabzı",
      expanded: true,
      controlSetRows: [
        ["adhoc_filters"],
        [
          {
            name: "show_median",
            config: {
              type: "CheckboxControl",
              label: "Ortancayı göster",
              default: true,
              renderTrigger: true,
            },
          },
        ],
      ],
    },
  ],
};
export default config;
