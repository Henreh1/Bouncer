import { ContainerBuilder, TextDisplayBuilder } from "discord.js";

const colours = {
  menu: 0xa970ff,
  success: 0x57f287,
  warning: 0xfee75c,
  error: 0xed4245,
  neutral: 0x95a5a6,
} as const;

export function text(content: string) {
  return new TextDisplayBuilder().setContent(content);
}

export function panel(kind: keyof typeof colours, content: string) {
  return new ContainerBuilder()
    .setAccentColor(colours[kind])
    .addTextDisplayComponents(text(content));
}
