/**
 * What a form would send, as one string. With `saved` it is what the server
 * put there: a form filled in before the page woke up still counts as changed.
 */
export function formText(form: HTMLFormElement, saved = false): string {
  const pairs: [string, string][] = [];
  for (const el of form.elements) {
    if (el instanceof HTMLSelectElement) {
      const option = saved
        ? ([...el.options].find((o) => o.defaultSelected) ?? el.options[0])
        : el.selectedOptions[0];
      pairs.push([el.name, option?.value ?? ""]);
    } else if (el instanceof HTMLTextAreaElement) {
      pairs.push([el.name, saved ? el.defaultValue : el.value]);
    } else if (el instanceof HTMLInputElement && el.name) {
      if (el.type !== "radio" && el.type !== "checkbox")
        pairs.push([el.name, saved ? el.defaultValue : el.value]);
      else if (saved ? el.defaultChecked : el.checked)
        pairs.push([el.name, el.value]);
    }
  }
  return JSON.stringify(pairs);
}
