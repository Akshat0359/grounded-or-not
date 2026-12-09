export const scenarios = [
  {
    id: "returns",
    label: "Retail returns",
    policy: `# Fern Market returns

- You may return unused items within thirty days of delivery.
- You must include a receipt with online returns.
- Final-sale items cannot be returned.`,
    answer: `You are allowed to return unused items within 30 days of delivery.
You may return unused items within 30 days.
You are required to include a receipt with online returns.
Final-sale items can be returned.`,
    question: "How long do I have to return unused items?",
  },
  {
    id: "expenses",
    label: "Travel expenses",
    policy: `# Birch Studio travel expenses

1. Employees must submit expense claims within fourteen days after travel.
2. Managers may approve reimbursements under $200.`,
    answer: `Employees are required to submit expense claims within 14 days after travel.
Employees may approve reimbursements under $200.
Managers may approve reimbursements up to $200.`,
    question: "Who can approve reimbursements?",
  },
  {
    id: "access",
    label: "Studio access",
    policy: `# Harbor Studio access

• If a staff member is present, guests are permitted to enter the studio.
• Members can cancel their booking at least forty-eight hours prior to the event.`,
    answer: `Guests may enter the studio if a staff member is present.
Guests can enter the studio.
Members may cancel their reservation at least 48 hours before the event.`,
    question: "Can guests enter the studio?",
  },
];
