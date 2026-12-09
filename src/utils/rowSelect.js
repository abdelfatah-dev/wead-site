// ضغطة على أي مكان في الصف = نفس تبديل الـcheckbox (إلا لو الضغطة على رابط أو زر أو حقل، أو المستخدم بيحدد نص)
const INTERACTIVE = 'a, button, input, select, textarea, label, [role="button"], [role="combobox"]';

export function selectableRow(selected, toggle) {
  return {
    'data-selectable': '',
    'data-selected': selected ? 'true' : 'false',
    onClick: (event) => {
      if (event.target.closest(INTERACTIVE)) return;
      if (window.getSelection()?.toString()) return;
      toggle();
    },
  };
}
