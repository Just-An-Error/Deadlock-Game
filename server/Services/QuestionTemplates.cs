namespace Soulspire.Server.Services;

/// <summary>
/// The 14 fixed question templates from docs/PROJECT.md. Vocabulary-bound: filter only uses
/// category and the closed tag list. Do not reorder — generator order depends on this list.
/// </summary>
public sealed record QuestionTemplate(
    string Id,
    string PromptEn,
    string PromptIt,
    string Category,
    string? Tag)
{
    public static readonly IReadOnlyList<QuestionTemplate> All =
    [
        new("hero-any", "Name any Deadlock hero.", "Nomina un qualsiasi eroe di Deadlock.", "hero", null),
        new("hero-gun", "Name a Deadlock hero who fights mainly with a gun.", "Nomina un eroe di Deadlock che combatte principalmente con le armi da fuoco.", "hero", "gun"),
        new("hero-melee", "Name a Deadlock hero who fights mainly in melee.", "Nomina un eroe di Deadlock che combatte principalmente in mischia.", "hero", "melee"),
        new("hero-mobile", "Name a Deadlock hero known for mobility.", "Nomina un eroe di Deadlock noto per la mobilità.", "hero", "mobile"),
        new("hero-tank", "Name a Deadlock hero built to soak damage.", "Nomina un eroe di Deadlock costruito per assorbire danni.", "hero", "tank"),
        new("hero-support", "Name a Deadlock hero who supports the team.", "Nomina un eroe di Deadlock che supporta la squadra.", "hero", "support"),
        new("hero-cc", "Name a Deadlock hero known for crowd control.", "Nomina un eroe di Deadlock noto per il controllo di folla.", "hero", "cc"),
        new("item-any", "Name any Deadlock item.", "Nomina un qualsiasi oggetto di Deadlock.", "item", null),
        new("item-weapon", "Name a Deadlock weapon item.", "Nomina un oggetto arma di Deadlock.", "item", "weapon"),
        new("item-armor", "Name a Deadlock vitality/armor item.", "Nomina un oggetto vitalità/armatura di Deadlock.", "item", "armor"),
        new("item-spirit", "Name a Deadlock spirit item.", "Nomina un oggetto spirito di Deadlock.", "item", "spirit"),
        new("location", "Name a place on the Deadlock map or in its world.", "Nomina un luogo della mappa di Deadlock o del suo mondo.", "location", null),
        new("figure", "Name a figure from Deadlock lore.", "Nomina una figura del lore di Deadlock.", "figure", null),
        new("creature", "Name a neutral creature or boss in Deadlock.", "Nomina una creatura neutrale o un boss di Deadlock.", "creature", null),
    ];
}
