import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { INTERVALS, intervalLabel, sortUnits } from './chartIntervals';

const PANEL_ID = 'interval-panel';

// 차트 위의 시간 간격 바와 펼침 메뉴.
// 바에는 고정한 간격(pinned)이 짧은 순서로 나오고, 고정하지 않은 간격을 골랐으면 그 뒤에 하나 더 나온다.
// 맨 끝의 펼침 버튼을 누르면 모든 간격이 "고정"과 "추가 가능" 두 묶음으로 나오는 패널이 열린다.
// 간격을 누르면 onSelect(unit)를 부른다. 패널은 펼침 버튼, 바깥 클릭, Esc로 닫는다.
// 패널의 "편집"을 누르면 간격을 눌러 두 묶음 사이로 옮길 수 있고, "저장"을 눌러야 onSavePinned(고정한 간격들)를 부른다.
// 저장하지 않고 닫으면 편집한 내용은 버린다.
const IntervalMenu = ({ selected, pinned, onSelect, onSavePinned }) => {
    const [open, setOpen] = useState(false);
    // 편집 중인 고정 목록. 편집 중이 아니면 null.
    const [draft, setDraft] = useState(null);
    const root = useRef(null);
    const bar = useRef(null);
    const toggle = useRef(null);
    // 편집에서 방금 옮긴 간격. 다른 묶음으로 옮겨 다시 그려지면 포커스를 잃으므로 다시 잡아 준다.
    const movedUnit = useRef(null);

    const editing = draft !== null;

    const close = useCallback(() => {
        setOpen(false);
        setDraft(null);
    }, []);

    useEffect(() => {
        if (!open) return undefined;
        const handleDown = (event) => {
            if (!root.current.contains(event.target)) close();
        };
        const handleKey = (event) => {
            if (event.key !== 'Escape') return;
            // 패널 안에서 닫았으면 포커스를 펼침 버튼으로 돌려준다.
            if (root.current.contains(document.activeElement)) toggle.current.focus();
            close();
        };
        // 차트는 터치를 직접 처리해 mousedown이 오지 않을 수 있어 pointerdown으로 받는다.
        document.addEventListener('pointerdown', handleDown);
        document.addEventListener('keydown', handleKey);
        return () => {
            document.removeEventListener('pointerdown', handleDown);
            document.removeEventListener('keydown', handleKey);
        };
    }, [open, close]);

    // 좁은 화면에서는 바가 가로로 넘어가므로, 고른 간격이 가려져 있으면 보이는 곳으로 넘긴다.
    useEffect(() => {
        const list = bar.current;
        const active = list.querySelector('[aria-pressed="true"]');
        if (!active) return;
        const start = active.offsetLeft;
        const end = start + active.offsetWidth;
        if (start < list.scrollLeft) list.scrollLeft = start;
        else if (end > list.scrollLeft + list.clientWidth) list.scrollLeft = end - list.clientWidth;
    }, [selected, pinned]);

    useLayoutEffect(() => {
        if (movedUnit.current === null) return;
        const chip = root.current.querySelector(`[data-unit="${movedUnit.current}"]`);
        movedUnit.current = null;
        if (chip) chip.focus();
    }, [draft]);

    const moveUnit = (unit) => {
        movedUnit.current = unit;
        setDraft((units) => (units.includes(unit) ? units.filter((item) => item !== unit) : sortUnits(units.concat(unit))));
    };

    const barUnits = pinned.includes(selected) ? pinned : pinned.concat(selected);
    const shownPinned = editing ? draft : pinned;
    const available = INTERVALS.map(({ unit }) => unit).filter((unit) => !shownPinned.includes(unit));

    const renderChip = (unit, isPinned) => {
        const label = intervalLabel(unit);
        const activeClass = unit === selected ? ' active' : '';
        if (!editing) {
            return (
                <button
                    type="button"
                    key={unit}
                    className={`interval-chip${activeClass}`}
                    aria-pressed={unit === selected}
                    onClick={() => onSelect(unit)}
                >
                    {label}
                </button>
            );
        }
        // 고정한 간격은 하나 이상 남긴다.
        const locked = isPinned && draft.length === 1;
        const action = isPinned ? `${label} 고정 해제` : `${label} 고정`;
        return (
            <button
                type="button"
                key={unit}
                data-unit={unit}
                className={`interval-chip${activeClass}`}
                aria-label={action}
                aria-disabled={locked}
                title={locked ? '고정한 간격은 하나 이상 남겨야 합니다' : action}
                onClick={() => {
                    if (!locked) moveUnit(unit);
                }}
            >
                {label}
                <span className="interval-chip-badge" aria-hidden="true">
                    {isPinned ? '−' : '+'}
                </span>
            </button>
        );
    };

    return (
        <div className="interval-menu" ref={root}>
            <div className="interval-bar" role="group" aria-label="차트 시간 간격">
                <div className="interval-list" ref={bar}>
                    {barUnits.map((unit) => (
                        <button
                            type="button"
                            key={unit}
                            className={unit === selected ? 'active' : ''}
                            aria-pressed={unit === selected}
                            onClick={() => onSelect(unit)}
                        >
                            {intervalLabel(unit)}
                        </button>
                    ))}
                </div>
                <button
                    type="button"
                    ref={toggle}
                    className="interval-toggle"
                    aria-haspopup="dialog"
                    aria-expanded={open}
                    aria-controls={PANEL_ID}
                    aria-label="시간 간격 전체 보기"
                    title="시간 간격 전체 보기"
                    onClick={() => (open ? close() : setOpen(true))}
                >
                    {open ? <ChevronUp size={16} aria-hidden="true" /> : <ChevronDown size={16} aria-hidden="true" />}
                </button>
            </div>
            {open && (
                <div id={PANEL_ID} className="interval-panel" role="dialog" aria-label="차트 시간 간격 선택">
                    <div className="interval-panel-head">
                        <span>고정</span>
                        <button
                            type="button"
                            className="interval-edit"
                            onClick={() => {
                                if (!editing) {
                                    setDraft(pinned);
                                    return;
                                }
                                onSavePinned(draft);
                                setDraft(null);
                            }}
                        >
                            {editing ? '저장' : '편집'}
                        </button>
                    </div>
                    <div className="interval-chips">{shownPinned.map((unit) => renderChip(unit, true))}</div>
                    <div className="interval-panel-head">
                        <span>추가 가능</span>
                    </div>
                    {available.length > 0 ? (
                        <div className="interval-chips">{available.map((unit) => renderChip(unit, false))}</div>
                    ) : (
                        <p className="interval-empty">모든 간격을 고정했습니다.</p>
                    )}
                </div>
            )}
        </div>
    );
};

export default IntervalMenu;
