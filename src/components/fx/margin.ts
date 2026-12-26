// The width of the blank strip on either side of the text, in pixels. The column is equally wide on every page.
export function marginBesideText(): number {
  const column = document.querySelector('main .page');
  return column ? Math.round(column.getBoundingClientRect().left + parseFloat(getComputedStyle(column).paddingLeft)) : 0;
}
