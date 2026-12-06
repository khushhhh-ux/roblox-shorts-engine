// Conservative verb matching for the legacy plain-language shot planner.
// Structured directed animation does not use these guesses.
export function createActionRules() {
  return [
    [/\b(push(?:es|ed|ing)?|shov(?:e|es|ed|ing))\b/i, 'push'],
    [/\b(hit(?:s|ting)?|smack(?:s|ed|ing)?|slap(?:s|ped|ping)?|whack(?:s|ed|ing)?|swing(?:s|ing)?|swung|swat(?:s|ted|ting)?|bonk(?:s|ed|ing)?)\b/i, 'swing'],
    [/\b(giv(?:e|es|ing)|gave|hand(?:s|ed|ing)?|pass(?:es|ed|ing)?|offer(?:s|ed|ing)?)\s/i, 'give'],
    [/\bhug(?:s|ged|ging)?\b/i, 'hug'],
    [/\bhigh[- ]?fiv(?:e|es|ed|ing)\b/i, 'highfive'],
    [/\bknock(?:s|ed|ing)?\b/i, 'knock'],
    [/\b(?:yell|scream|shout|rant|roar)(?:s|ed|ing)?\b/i, 'yell'],
    [/\b(argu(?:e|es|ed|ing)|complain(?:s|ed|ing)?|scold(?:s|ed|ing)?|nag(?:s|ged|ging)?|lectur(?:e|es|ed|ing)|demand(?:s|ed|ing)?|bark(?:s|ed|ing)?)\b/i, 'argue'],
    [/\b(carr(?:y|ies|ied|ying)|bring(?:s|ing)?|brought|deliver(?:s|ed|ing)?|haul(?:s|ed|ing)?)\b/i, 'carry'],
    [/\b(?:hold(?:s|ing)?|held)\s+up\b|\brais(?:e|es|ed|ing)\s+(?:(?:a|an|the|his|her|their|its)\s+)?(?:arms?|hands?|sign|card|badge|note|phone|paper|trophy|medal|cup|bowl|box|book|torch|flashlight|wand)\b|\bshow(?:s|ed|ing)?\s+(?:(?:a|an|the|his|her|their)\s+)?(?:sign|card|badge|note|phone|paper)\b/i, 'holdup'],
    [/\b(lift(?:s|ed|ing)?|pick(?:s|ed|ing)?\s+(?:(?:it|her|him|them)\s+)?up|hoist(?:s|ed|ing)?)\b/i, 'lift'],
    [/\b(recoil(?:s|ed|ing)?|step(?:s|ped|ping)?\s+back|flinch(?:es|ed|ing)?|gasp(?:s|ed|ing)?|jump(?:s|ed|ing)?\s+back|back(?:s|ed|ing)?\s+away)\b/i, 'recoil'],
    [/\b(peek(?:s|ed|ing)?|peer(?:s|ed|ing)?|look(?:s|ed|ing)?\s+out|spot(?:s|ted|ting)?|spies|spy|spying|watch(?:es|ed|ing)?)\b/i, 'peek'],
    [/\b(jump(?:s|ed|ing)?|hop(?:s|ped|ping)?|bounc(?:e|es|ed|ing)|leap(?:s|ed|ing)?|leapt)\b/i, 'jump'],
    [/\b(danc(?:e|es|ed|ing)|moonwalk(?:s|ed|ing)?|groov(?:e|es|ed|ing))\b/i, 'dance'],
    [/\b(cheer(?:s|ed|ing)?|celebrat(?:e|es|ed|ing)|arms\s+up|win(?:s|ning)?|won)\b/i, 'cheer'],
    [/\bpoint(?:s|ed|ing)?\b/i, 'point'],
    [/\b(laugh(?:s|ed|ing)?|giggl(?:e|es|ed|ing))\b/i, 'laugh'],
    [/\bwav(?:e|es|ed|ing)\b/i, 'wave'],
    [/\bface[- ]?palm(?:s|ed|ing)?\b|\bhead\s+in\s+(?:his|her|their)\s+hands?\b/i, 'facepalm'],
    [/\bclap(?:s|ped|ping)?\b/i, 'clap'],
    [/\bshrug(?:s|ged|ging)?\b/i, 'shrug'],
    [/\bstomp(?:s|ed|ing)?\b/i, 'stomp'],
    [/\bflex(?:es|ed|ing)?\b/i, 'flex'],
    [/\bbow(?:s|ed|ing)?\b/i, 'bow'],
    [/\bsalut(?:e|es|ed|ing)\b/i, 'salute'],
    [/\b(think(?:s|ing)?|thought|wonder(?:s|ed|ing)?|plan(?:s|ned|ning)?)\b/i, 'think'],
    [/\b(cr(?:y|ies|ied|ying)|sob(?:s|bed|bing)?)\b/i, 'cry'],
    [/\bnod(?:s|ded|ding)?\b/i, 'nod'],
    [/\bshak(?:e|es|ing)\s+(?:his|her|their)\s+head\b|\bshook\s+(?:his|her|their)\s+head\b|\brefus(?:e|es|ed|ing)\b/i, 'no'],
    [/\blook(?:s|ed|ing)?\s+around\b|\bsearch(?:es|ed|ing)?\b/i, 'look']
  ]
}

export const WALK = /\b(walk(?:s|ed|ing)?|run(?:s|ning)?|ran|sprint(?:s|ed|ing)?|rush(?:es|ed|ing)?|march(?:es|ed|ing)?|storm(?:s|ed|ing)?|enter(?:s|ed|ing)?|com(?:e|es|ing)\s+in|came\s+in|arriv(?:e|es|ed|ing)|leav(?:e|es|ing)|head(?:s|ed|ing)?\s+(?:in|out|off))\b/i
export const STATIONARY = /\b(stand(?:s|ing)?|stood|wait(?:s|ed|ing)?|frozen|freez(?:e|es|ing)|star(?:e|es|ed|ing)|paus(?:e|es|ed|ing)|brac(?:e|es|ed|ing))\b|\b(?:hold(?:s|ing)?|held|stay(?:s|ed|ing)?)\s+still\b/i
export const primaryActionClause = (text) => String(text ?? '').split(/\b(?:while|as)\b/i)[0]
