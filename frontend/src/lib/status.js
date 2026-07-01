// Map de status (valor DB → label PT-BR)
export const STATUS_LABELS = {
  upcoming: "Próximo",
  live: "Ao vivo",
  completed: "Concluído",
};

export const STATUS_OPTIONS = [
  { value: "upcoming", label: "Próximo" },
  { value: "live", label: "Ao vivo" },
  { value: "completed", label: "Concluído" },
];

export const statusLabel = (s) => STATUS_LABELS[s] || s;
