/* OVERHUMAN — asking a model to answer without thinking first.

   Both everyday models think by default, and the thinking is paid out of
   max_tokens before a word of the answer exists. A route with room for a short
   answer (60 to 1400 tokens) then gets nothing back, or JSON cut in half:
   27 Dec 2026, on the live app, "Look it up", the swap and "why" were all
   answered by Claude and all thrown away as empty or shapeless.

   The switch is not the same word on every model
   (https://platform.claude.com/docs/en/build-with-claude/thinking/reference/configuration):
     Claude Haiku 5.5    {type:'disabled'}
     Claude Sonnet 5.5   {type:'between_tools'}; 'disabled' is a 400, so the
                         backup model would refuse the very call it is there
                         to save
   Both hold at effort high or below; we send no effort (the default is
   medium). Any other model is sent nothing: an unknown switch is a 400. */
const OFF = { 'claude-haiku-5-5': 'disabled', 'claude-sonnet-5-5': 'between_tools' };

/* The part of the request body that says so: {thinking:{type}} or {}. */
export function noThink(model) {
  return OFF[model] ? { thinking: { type: OFF[model] } } : {};
}
