/** 전각·반각, 대소문자, 띄어쓰기, 하이픈 차이를 없앤다. */
export const normalize = (text: string) => text.normalize('NFKC').toLowerCase().replace(/[\s\-‐–]+/g, '')
