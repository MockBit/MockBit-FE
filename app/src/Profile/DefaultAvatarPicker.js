import React from 'react';
import { defaultProfileImageUrl } from '../api/users';
import { apiUrl } from '../config';
import './Avatar.css';

// 서버가 준 색상 값을 스타일에 넣기 전에 형식을 확인한다 (#RGB, #RRGGBB, #RRGGBBAA).
const HEX_COLOR = /^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;

// 기본 프로필 사진 고르기 (회원가입, 내 정보).
// images는 [{ key, name, imageUrl }], value는 고른 사진의 key. 고르면 onChange(key)로 알린다.
// colors([{ key, name, hex }])가 있으면 사진 아래에 배경 색상도 고를 수 있다. color는 고른 색상의 key이고,
// null이면 사진마다 정해진 기본 배경이다. 색상을 고르면 onColorChange(key | null)로 알리고, 사진들도 그 배경으로 보인다.
// 같은 화면에 둘 이상 놓을 때는 name을 다르게 준다.
const DefaultAvatarPicker = ({
    images,
    value,
    onChange,
    colors = [],
    color = null,
    onColorChange,
    disabled = false,
    name = 'default-avatar',
}) => (
    <>
        <div className="avatar-picker" role="radiogroup" aria-label="기본 프로필 사진">
            {images.map((image) => (
                <label
                    key={image.key}
                    className={`avatar-option ${value === image.key ? 'is-selected' : ''}`}
                    title={image.name}
                >
                    <input
                        type="radio"
                        name={name}
                        value={image.key}
                        checked={value === image.key}
                        disabled={disabled}
                        aria-label={image.name}
                        onChange={() => onChange(image.key)}
                    />
                    <img src={apiUrl(defaultProfileImageUrl(image.imageUrl, color))} alt="" loading="lazy" />
                </label>
            ))}
        </div>
        {colors.length > 0 && (
            <div className="avatar-color-field">
                <span className="avatar-color-title">배경 색상</span>
                <div className="avatar-colors" role="radiogroup" aria-label="배경 색상">
                    <label className={`avatar-color ${color === null ? 'is-selected' : ''}`} title="기본 (사진마다 다름)">
                        <input
                            type="radio"
                            name={`${name}-color`}
                            value=""
                            checked={color === null}
                            disabled={disabled}
                            aria-label="기본 배경"
                            onChange={() => onColorChange(null)}
                        />
                        <span className="avatar-color-swatch is-default" aria-hidden="true" />
                    </label>
                    {colors.map((item) => (
                        <label
                            key={item.key}
                            className={`avatar-color ${color === item.key ? 'is-selected' : ''}`}
                            title={item.name}
                        >
                            <input
                                type="radio"
                                name={`${name}-color`}
                                value={item.key}
                                checked={color === item.key}
                                disabled={disabled}
                                aria-label={item.name}
                                onChange={() => onColorChange(item.key)}
                            />
                            <span
                                className="avatar-color-swatch"
                                aria-hidden="true"
                                style={HEX_COLOR.test(item.hex) ? { backgroundColor: item.hex } : undefined}
                            />
                        </label>
                    ))}
                </div>
            </div>
        )}
    </>
);

export default DefaultAvatarPicker;
