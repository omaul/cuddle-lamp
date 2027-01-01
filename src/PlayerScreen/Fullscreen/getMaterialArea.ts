import type { Area } from '../../layout/types';

export interface MeasuredArea {
    area: Area;
    /** Размер окна, в котором измерена зона. */
    width: number;
    height: number;
}

/**
 * Зона рисунка материала в полном экране. Рисунок задан в долях зоны, и зона на весь экран его растянула бы.
 * Поэтому пропорции у неё прежние, а на Mac она растёт вместе с окном. После поворота прежняя зона не подходит,
 * и рисунок встаёт в середину.
 */
export function getMaterialArea(measured: MeasuredArea | undefined, width: number, height: number): Area {
    if (measured && (measured.width > measured.height) === (width > height)) {
        const { area } = measured;
        const scaleX = width / measured.width;
        const scaleY = height / measured.height;
        // Окно может вырасти по сторонам неодинаково. По меньшей из них зона точно поместится.
        const scale = Math.min(scaleX, scaleY);
        return {
            x: (area.x + area.width / 2) * scaleX - area.width * scale / 2,
            y: (area.y + area.height / 2) * scaleY - area.height * scale / 2,
            width: area.width * scale,
            height: area.height * scale,
        };
    }
    const side = Math.min(width, height);
    return { x: (width - side) / 2, y: (height - side) / 2, width: side, height: side };
}
