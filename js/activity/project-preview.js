/* global PALETTEFILLCOLORS, PALETTESTROKECOLORS, platformColor, safeSVG */

class ProjectPreview {
    constructor(protoBlockDict) {
        this.protoBlockDict = protoBlockDict;
    }

    render(projectData, container) {
        if (
            !Array.isArray(projectData) ||
            projectData.some(
                entry =>
                    !Array.isArray(entry) ||
                    entry.length < 5 ||
                    !Number.isFinite(entry[2]) ||
                    !Number.isFinite(entry[3]) ||
                    !Array.isArray(entry[4])
            )
        ) {
            throw new Error("Invalid historical project data");
        }

        this.blockMap = new Map(projectData.map(entry => [entry[0], entry]));

        this.stackSizeCache = new Map();

        const blocks = projectData
            .filter(entry => {
                const name = Array.isArray(entry[1]) ? entry[1][0] : entry[1];

                return name !== "hidden" && name !== "hiddennoflow";
            })
            .map(entry => this.generateArtwork(entry))
            .filter(Boolean);

        if (blocks.length === 0) {
            throw new Error("No blocks available to preview");
        }

        const minX = Math.min(...blocks.map(block => block.x));
        const minY = Math.min(...blocks.map(block => block.y));

        const preview = document.createElement("div");

        preview.style.cssText = "position:relative;transform-origin:top left;";

        for (const block of blocks) {
            const img = document.createElement("img");

            img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(block.svg);

            img.alt = block.name;
            img.draggable = false;

            img.style.cssText = `
            position:absolute;
            left:${block.x - minX + 20}px;
            top:${block.y - minY + 20}px;
            pointer-events:none;
            user-select:none;
        `;

            preview.appendChild(img);
        }

        const width = Math.max(...blocks.map(block => block.x - minX + block.width + 40));

        const height = Math.max(...blocks.map(block => block.y - minY + block.height + 40));

        preview.style.width = `${width}px`;
        preview.style.height = `${height}px`;

        const wrapper = document.createElement("div");
        wrapper.style.cssText = "position:relative;overflow:hidden;";
        wrapper.appendChild(preview);

        container.replaceChildren(wrapper);

        let zoom = 1;

        const setZoom = value => {
            zoom = Math.min(2, Math.max(0.001, value));

            wrapper.style.width = `${width * zoom}px`;
            wrapper.style.height = `${height * zoom}px`;

            preview.style.transform = `scale(${zoom})`;

            container.scrollTop = 0;
            container.scrollLeft = 0;

            return zoom;
        };

        setZoom(1);

        return {
            zoomIn: () => setZoom(zoom * 1.25),
            zoomOut: () => setZoom(zoom / 1.25),
            fit: () =>
                setZoom(Math.min(1, container.clientWidth / width, container.clientHeight / height))
        };
    }

    getArgumentSlots(proto, connections, visited = new Set()) {
        if (proto?.args !== 2 || !proto.expandable || !["twoarg", "arg"].includes(proto.style)) {
            return [];
        }

        return [1, 2].map(index => {
            const id = connections[index];

            if (id === null || id === undefined || visited.has(id)) {
                return 1;
            }

            const entry = this.blockMap.get(id);

            if (!entry) return 1;

            visited.add(id);

            const block = entry[1];
            const name = Array.isArray(block) ? block[0] : block;
            const childProto = this.protoBlockDict[name];

            let size = childProto?.size ?? 1;

            const slots = this.getArgumentSlots(childProto, entry[4], visited);

            for (const slot of slots) {
                size += slot - 1;
            }

            visited.delete(id);

            return Math.max(1, size);
        });
    }

    getClampSlots(proto, connections, visited = new Set()) {
        const sizeOf = id => Math.max(1, this.getStackSize(id, visited));

        switch (proto?.style) {
            case "doubleclamp":
                return [
                    sizeOf(connections[connections.length - 2]),
                    sizeOf(connections[connections.length - 3])
                ];

            case "argflowclamp":
                return [sizeOf(connections[1])];

            case "clamp":
                return [sizeOf(connections[proto.isLeftClamp ? 1 : connections.length - 2])];

            default:
                return [];
        }
    }

    getStackSize(id, visited = new Set()) {
        if (id === null || id === undefined || visited.has(id)) {
            return 0;
        }

        if (this.stackSizeCache.has(id)) {
            return this.stackSizeCache.get(id);
        }

        const entry = this.blockMap.get(id);

        if (!entry) return 0;

        visited.add(id);

        const block = entry[1];
        const connections = entry[4] || [];
        const name = Array.isArray(block) ? block[0] : block;
        const proto = this.protoBlockDict[name];

        let size = proto?.size ?? 1;

        for (const slot of this.getArgumentSlots(proto, connections, visited)) {
            size += slot - 1;
        }

        for (const slots of this.getClampSlots(proto, connections, visited)) {
            size += slots;
        }

        if (connections.length > 1 && proto?.style !== "argflowclamp") {
            size += this.getStackSize(connections[connections.length - 1], visited);
        }

        visited.delete(id);
        this.stackSizeCache.set(id, size);

        return size;
    }

    generateArtwork(blockData) {
        const [id, block, x, y, connections] = blockData;

        const name = Array.isArray(block) ? block[0] : block;
        const data = Array.isArray(block) ? block[1] : {};

        const proto = this.protoBlockDict[name];

        if (!proto || typeof proto.generator !== "function") {
            return null;
        }

        const clampSlots = this.getClampSlots(proto, connections || []);

        const slots = clampSlots.length
            ? clampSlots
            : this.getArgumentSlots(proto, connections || []);

        const [artwork, docks, width, height] = proto.generator(...slots);

        const label = data?.value ?? proto.staticLabels?.[0] ?? name;
        const palette = proto.palette?.name;

        const svg = artwork
            .replace(/fill_color/g, PALETTEFILLCOLORS[palette])
            .replace(/stroke_color/g, PALETTESTROKECOLORS[palette])
            .replace(/block_text_color/g, platformColor.blockText)
            .replace(/block_label/g, () => safeSVG(String(label)))
            .replace(/arg_label_(\d+)/g, (_, index) =>
                safeSVG(String(proto.staticLabels?.[index] || ""))
            );

        return {
            id,
            name,
            x,
            y,
            connections,
            svg,
            docks,
            width,
            height
        };
    }
}

if (typeof module !== "undefined" && module.exports) {
    module.exports = ProjectPreview;
}
