import React from 'react';

const groupDigits = (digits) => digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',');

// 콤마 없는 숫자 문자열("1234567.5")을 입력칸에 보여 줄 글자("1,234,567.5")로 바꾼다.
export const withCommas = (value) => {
    if (value === '') return '';
    const [integer, fraction] = value.split('.');
    return groupDigits(integer) + (fraction !== undefined ? `.${fraction}` : '');
};

// 숫자로 치지 않는 글자. 소수를 받는 칸이면 소수점은 남긴다.
const unusedChars = (maxDecimals) => (maxDecimals > 0 ? /[^\d.]/g : /\D/g);

// 입력한 글자에서 숫자(소수를 받는 칸이면 소수점 하나까지)만 남긴다.
const toPlainNumber = (text, maxDecimals) => {
    let plain = text.replace(unusedChars(maxDecimals), '');
    const dot = plain.indexOf('.');
    if (dot !== -1) {
        plain = plain.slice(0, dot + 1) + plain.slice(dot + 1).replace(/\./g, '').slice(0, maxDecimals);
    }
    plain = plain.replace(/^0+(?=\d)/, '');
    return plain.startsWith('.') ? `0${plain}` : plain;
};

// 콤마를 뺀 글자 수(count)만큼 지난 자리. 콤마가 새로 끼거나 빠져도 커서가 같은 숫자 뒤에 남게 한다.
const caretAfter = (text, count) => {
    if (count <= 0) return 0;
    let seen = 0;
    for (let index = 0; index < text.length; index += 1) {
        if (text[index] !== ',') seen += 1;
        if (seen === count) return index + 1;
    }
    return text.length;
};

// 천 단위 콤마를 자동으로 넣는 숫자 입력칸.
// value와 onChange로 주고받는 값은 콤마 없는 숫자 문자열이라 그대로 서버에 보낼 수 있다.
// maxDecimals가 0이면 정수만, 그보다 크면 그 자릿수까지 소수를 받는다.
const NumberInput = ({ value, onChange, maxDecimals = 0, ...props }) => {
    const handleChange = (event) => {
        const input = event.target;
        const plain = toPlainNumber(input.value, maxDecimals);
        const display = withCommas(plain);
        const typedBeforeCaret = input.value.slice(0, input.selectionStart).replace(unusedChars(maxDecimals), '').length;
        const caret = caretAfter(display, typedBeforeCaret);

        // 화면 글자와 커서를 먼저 맞춰 둔다. 이어서 React가 같은 글자로 다시 그려도 커서는 그대로 남는다.
        input.value = display;
        input.setSelectionRange(caret, caret);
        onChange(plain);
    };

    return (
        <input
            {...props}
            type="text"
            inputMode={maxDecimals > 0 ? 'decimal' : 'numeric'}
            autoComplete="off"
            value={withCommas(value)}
            onChange={handleChange}
        />
    );
};

export default NumberInput;
