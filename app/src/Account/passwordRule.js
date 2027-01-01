// 비밀번호 규칙. BE와 같다: 8~14자, 영문자·숫자·특수문자(!@#$%^&*()_+-=) 각 1개 이상.
const PASSWORD_PATTERN = /^(?=.*[a-zA-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=]).{8,14}$/;

export const PASSWORD_RULE_TEXT = '8~14자, 영문·숫자·특수문자(!@#$%^&*()_+-=) 각 1개 이상';

export const isValidPassword = (password) => PASSWORD_PATTERN.test(password);
