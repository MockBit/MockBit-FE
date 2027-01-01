import React from 'react';

// 비밀번호 입력칸. hint에는 입력칸 아래에 둘 안내 문구를 넣는다.
const PasswordField = ({ id, label, value, onChange, autoComplete, hint }) => (
    <div className="myinfo-field">
        <label htmlFor={id}>{label}</label>
        <input
            id={id}
            type="password"
            autoComplete={autoComplete}
            value={value}
            onChange={(event) => onChange(event.target.value)}
        />
        {hint}
    </div>
);

export default PasswordField;
