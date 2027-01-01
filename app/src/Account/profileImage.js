// 프로필 사진으로 올릴 파일을 서버가 받는 형태로 맞춘다.
// 서버는 JPEG·PNG·GIF, 5MB 이하, 가로×세로 1,600만 화소 이하만 받는다.
// 너무 큰 파일은 응답이 끊길 수 있어, 조건을 넘는 사진은 올리기 전에 여기서 줄인다.

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const MAX_IMAGE_PIXELS = 16000000;
export const IMAGE_RULE_TEXT = 'JPEG·PNG·GIF 사진, 5MB 이하';

const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/gif'];
// 다시 만들 때의 긴 변 길이. 서버가 어차피 512px 정사각형으로 줄여 저장한다.
const MAX_SIDE = 1024;

const loadImage = (file) =>
    new Promise((resolve, reject) => {
        const url = URL.createObjectURL(file);
        const image = new Image();
        image.onload = () => {
            URL.revokeObjectURL(url);
            resolve(image);
        };
        image.onerror = () => {
            URL.revokeObjectURL(url);
            reject(new Error('이 파일은 사진으로 열 수 없습니다. 다른 사진을 골라주세요.'));
        };
        image.src = url;
    });

// 사진을 캔버스에 줄여 그려 JPEG로 다시 만든다 (WebP 같은 다른 형식, 5MB나 1,600만 화소를 넘는 사진용).
const toJpeg = async (image) => {
    const scale = Math.min(1, MAX_SIDE / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext('2d');
    // JPEG에는 투명이 없으니 흰 바탕을 깐다.
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);

    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.9));
    if (!blob) throw new Error('사진을 변환하지 못했습니다. 다른 사진을 골라주세요.');
    return new File([blob], 'profile.jpg', { type: 'image/jpeg' });
};

// 그대로 올릴 수 있으면 원본을, 아니면 JPEG로 바꾼 파일을 돌려준다. 올릴 수 없으면 Error를 던진다.
export const prepareProfileImage = async (file) => {
    if (!file.type.startsWith('image/')) throw new Error('사진 파일만 올릴 수 있습니다.');
    if (file.size === 0) throw new Error('빈 파일입니다. 다른 사진을 골라주세요.');
    if (ACCEPTED_TYPES.includes(file.type) && file.size <= MAX_IMAGE_BYTES) {
        // 화소 수를 읽지 못하면 그대로 올려 서버가 판단하게 한다.
        const image = await loadImage(file).catch(() => null);
        if (!image || image.naturalWidth * image.naturalHeight <= MAX_IMAGE_PIXELS) return file;
        return toJpeg(image);
    }

    const converted = await toJpeg(await loadImage(file));
    if (converted.size > MAX_IMAGE_BYTES) throw new Error('사진이 너무 큽니다. 5MB 이하의 사진을 골라주세요.');
    return converted;
};
