
"use client";
import Button from "@/components/ui/Button";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import type { ChangeEvent, RefObject } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import type { ThreeEvent } from "@react-three/fiber";
import {
    Environment,
    OrbitControls,
    Text,
    useGLTF,
} from "@react-three/drei";
import * as THREE from "three";

/* =========================================================
   TYPES
========================================================= */

export type FrontDirection = "+X" | "-X";

type AwardType = "medal" | "plaque" | "trophy" | "other";

interface PositioningConfig {
    horizontalLimit: number;
    verticalMin: number;
    verticalMax: number;
    defaultY: number;
}

export interface DesignElement {
    id: string;
    type: "text" | "image";
    text: string;
    image: string | null;
    x: number;
    y: number;
    size: number;
    rotation: number;
    color: string;
    fontFamily: string;
}

export interface AreaDesign {
    elements: DesignElement[];
}

export interface ProductCustomization {
    product_id: number;
    front_direction: FrontDirection;
    background_color: string;
    body: AreaDesign;
}

interface Product {
    id: number;
    product_name: string;
    product_type?: string;
    product_glb: string | null;
    is_customizable?: boolean;
}

interface ProductCustomizerProps {
    product: Product;
    onSave?: (
        customization: ProductCustomization,
        previewBlob?: Blob | null
    ) => void | Promise<void>;
}

function CanvasSnapshotBridge({
    captureRef,
}: {
    captureRef: RefObject<(() => Promise<Blob | null>) | null>;
}) {
    const { gl, scene, camera } = useThree();

    useEffect(() => {
        captureRef.current = () =>
            new Promise((resolve) => {
                gl.render(scene, camera);
                gl.domElement.toBlob((blob) => resolve(blob), "image/png");
            });

        return () => {
            captureRef.current = null;
        };
    }, [gl, scene, camera, captureRef]);

    return null;
}

/* =========================================================
   CONSTANTS
========================================================= */

const API_URL = process.env.NEXT_PUBLIC_API_URL || "/api";

const MIN_ELEMENT_SIZE = 0.04;
const MAX_IMAGE_SIZE = 0.85;
const TEXT_PX_SCALE = 300; // 0.04 -> 12px, 0.50 -> 150px

function createDuplicateElementId(type: DesignElement["type"]): string {
    return `${type}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

const LUXURY_TEXT_COLORS = [
    { label: "Gold", value: "#D4AF37" },
    { label: "Obsidian", value: "#171717" },
    { label: "Ivory", value: "#F7F5EF" },
    { label: "Silver", value: "#C0C0C0" },
    { label: "Bronze", value: "#B87333" },
    { label: "Royal Blue", value: "#1E3A8A" },
];

const BODY_SURFACE_PADDING = 0.94;

/*
 * Each award type has its own positioning configuration.
 *
 * Positive Y = upper portion of the design surface.
 * Negative Y = lower portion of the design surface.
 */

const POSITIONING_CONFIGS: Record<AwardType, PositioningConfig> = {
    medal: {
        horizontalLimit: 0.47,
        verticalMin: 0.5,
        verticalMax: 1.3,
        defaultY: 0.9,
    },

    plaque: {
        horizontalLimit: 0.40,
        verticalMin: 0.10,
        verticalMax: 1.0,
        defaultY: 0.40,
    },

    trophy: {
        horizontalLimit: 0.35,
        verticalMin: 0.10,
        verticalMax: 0.80,
        defaultY: 0.40,
    },

    other: {
        horizontalLimit: 0.47,
        verticalMin: 0.10,
        verticalMax: 1.00,
        defaultY: 0.50,
    },
};

const FRONT_DIRECTIONS: {
    value: FrontDirection;
    label: string;
}[] = [
    { value: "+X", label: "X+ Front" },
    { value: "-X", label: "X- Front" },
];

const BACKGROUND_OPTIONS = [
    { value: "warm", label: "Warm", color: "#f3e7d7" },
    { value: "studio", label: "Studio", color: "#dfe5ec" },
    { value: "neon", label: "Neon", color: "#171329" },
    { value: "white", label: "White", color: "#ffffff" },
] as const;

type BackgroundPreset =
    (typeof BACKGROUND_OPTIONS)[number]["value"];

const FONT_OPTIONS = [
    { value: "default", label: "Default", url: null },
    {
        value: "dancing-script",
        label: "Dancing Script",
        url: "/fonts/DancingScript.ttf",
    },
    {
        value: "great-vibes",
        label: "Great Vibes",
        url: "/fonts/GreatVibes-Regular.ttf",
    },
    {
        value: "pacifico",
        label: "Pacifico",
        url: "/fonts/Pacifico-Regular.ttf",
    },
    {
        value: "caveat",
        label: "Caveat",
        url: "/fonts/Caveat.ttf",
    },
    {
        value: "satisfy",
        label: "Satisfy",
        url: "/fonts/Satisfy-Regular.ttf",
    },
];

/* =========================================================
   AWARD TYPE DETECTION
========================================================= */

function detectAwardType(product: Product): AwardType {
    const productType = (product.product_type ?? "").toLowerCase();
    const productName = (product.product_name ?? "").toLowerCase();

    const productInfo = `${productType} ${productName}`;

    if (
        productInfo.includes("medal") ||
        productInfo.includes("medallion")
    ) {
        return "medal";
    }

    if (
        productInfo.includes("plaque") ||
        productInfo.includes("wall plate") ||
        productInfo.includes("recognition plate")
    ) {
        return "plaque";
    }

    if (
        productInfo.includes("trophy") ||
        productInfo.includes("cup award") ||
        productInfo.includes("champion cup")
    ) {
        return "trophy";
    }

    return "other";
}

/* =========================================================
   HELPERS
========================================================= */

function createEmptyArea(): AreaDesign {
    return {
        elements: [],
    };
}

function createEmptyElement(
    type: "text" | "image",
    positioning: PositioningConfig
): DesignElement {
    return {
        id: crypto.randomUUID(),
        type,
        text: type === "text" ? "Your Text" : "",
        image: null,
        x: 0,
        y: positioning.defaultY,
        size: 0.12,
        rotation: 0,
        color: "#111111",
        fontFamily: "default",
    };
}

import { resolveMediaUrl } from "@/lib/mediaUrl";

function getModelUrl(path: string | null): string | null {
    return resolveMediaUrl(path, null);
}

/*
 * Calculates the front design surface from the selected
 * BODY mesh bounds only.
 *
 * X+ = positive X side.
 * X- = negative X side.
 */

function getFaceTransform(
    direction: FrontDirection,
    bounds: THREE.Box3
) {
    const min = bounds.min;
    const max = bounds.max;

    const width = max.z - min.z;
    const height = max.y - min.y;
    const depth = max.x - min.x;

    const centerY = (min.y + max.y) / 2;
    const centerZ = (min.z + max.z) / 2;

    const offset = Math.max(depth * 0.002, 0.001);

    if (direction === "+X") {
        return {
            position: [
                max.x + offset,
                centerY,
                centerZ,
            ] as [number, number, number],

            rotation: [
                0,
                Math.PI / 2,
                0,
            ] as [number, number, number],

            width,
            height,
        };
    }

    return {
        position: [
            min.x - offset,
            centerY,
            centerZ,
        ] as [number, number, number],

        rotation: [
            0,
            -Math.PI / 2,
            0,
        ] as [number, number, number],

        width,
        height,
    };
}

/* =========================================================
   CAMERA CONTROLLER
========================================================= */

function CameraFrontController({
    direction,
}: {
    direction: FrontDirection;
}) {
    const { camera } = useThree();

    useEffect(() => {
        camera.position.set(
            direction === "+X" ? 7.5 : -7.5,
            0,
            0
        );

        camera.up.set(0, 1, 0);
        camera.lookAt(0, 0, 0);
        camera.updateProjectionMatrix();
    }, [camera, direction]);

    return null;
}

/* =========================================================
   FACE POSITIONING
========================================================= */

function getFaceLocalPoint(
    ray: THREE.Ray,
    faceGroup: THREE.Group
): THREE.Vector3 | null {
    faceGroup.updateWorldMatrix(true, false);

    const worldPosition = new THREE.Vector3();
    faceGroup.getWorldPosition(worldPosition);

    const normal = new THREE.Vector3(0, 0, 1)
        .applyQuaternion(
            faceGroup.getWorldQuaternion(
                new THREE.Quaternion()
            )
        )
        .normalize();

    const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(
        normal,
        worldPosition
    );

    const intersection = new THREE.Vector3();

    if (!ray.intersectPlane(plane, intersection)) {
        return null;
    }

    return faceGroup.worldToLocal(intersection.clone());
}

/* =========================================================
   IMAGE ELEMENT
========================================================= */

function ImageElement({
    element,
    areaHeight,
}: {
    element: DesignElement;
    areaHeight: number;
}) {
    const texture = useMemo(() => {
        if (!element.image) return null;

        const loader = new THREE.TextureLoader();
        const loadedTexture = loader.load(element.image);

        loadedTexture.colorSpace = THREE.SRGBColorSpace;
        loadedTexture.anisotropy = 8;

        return loadedTexture;
    }, [element.image]);

    useEffect(() => {
        return () => {
            texture?.dispose();
        };
    }, [texture]);

    if (!texture) return null;

    const size = element.size * areaHeight;

    return (
        <mesh position={[0, 0, 0.001]}>
            <planeGeometry args={[size, size]} />

            <meshBasicMaterial
                map={texture}
                transparent
                side={THREE.DoubleSide}
                depthTest={false}
                toneMapped={false}
            />
        </mesh>
    );
}

/* =========================================================
   DRAGGABLE ELEMENT
========================================================= */

interface DraggableElementProps {
    element: DesignElement;
    areaWidth: number;
    areaHeight: number;
    positioning: PositioningConfig;
    faceGroupRef: RefObject<THREE.Group | null>;
    selected: boolean;
    onSelect: () => void;
    onUpdate: (
        id: string,
        changes: Partial<DesignElement>
    ) => void;
    setIsDragging: (value: boolean) => void;
}

function DraggableElement({
    element,
    areaWidth,
    areaHeight,
    positioning,
    faceGroupRef,
    selected,
    onSelect,
    onUpdate,
    setIsDragging,
}: DraggableElementProps) {
    const { camera, raycaster, gl } = useThree();

    const dragOffset = useRef(new THREE.Vector3());
    const isDragging = useRef(false);

    const positionX = element.x * areaWidth;
    const positionY = element.y * areaHeight;

    const elementSize = element.size * areaHeight;

    const getPointerLocalPoint = (
        event: ThreeEvent<PointerEvent>
    ) => {
        const faceGroup = faceGroupRef.current;

        if (!faceGroup) return null;

        const rect = gl.domElement.getBoundingClientRect();

        const pointer = new THREE.Vector2(
            ((event.clientX - rect.left) / rect.width) * 2 - 1,
            -((event.clientY - rect.top) / rect.height) * 2 + 1
        );

        raycaster.setFromCamera(pointer, camera);

        return getFaceLocalPoint(
            raycaster.ray,
            faceGroup
        );
    };

    const handlePointerDown = (
        event: ThreeEvent<PointerEvent>
    ) => {
        event.stopPropagation();

        onSelect();

        const localPoint = getPointerLocalPoint(event);

        if (!localPoint) return;

        dragOffset.current.set(
            localPoint.x - positionX,
            localPoint.y - positionY,
            0
        );

        isDragging.current = true;

        setIsDragging(true);

        try {
            if (event.target instanceof Element) {
                event.target.setPointerCapture(event.pointerId);
            }
        } catch {
            // Ignore unsupported pointer capture.
        }
    };

    const handlePointerMove = (
        event: ThreeEvent<PointerEvent>
    ) => {
        if (!isDragging.current) return;

        event.stopPropagation();

        const localPoint = getPointerLocalPoint(event);

        if (!localPoint) return;

        const nextX =
            (localPoint.x - dragOffset.current.x) /
            areaWidth;

        const nextY =
            (localPoint.y - dragOffset.current.y) /
            areaHeight;

        onUpdate(element.id, {
            x: THREE.MathUtils.clamp(
                nextX,
                -positioning.horizontalLimit,
                positioning.horizontalLimit
            ),

            y: THREE.MathUtils.clamp(
                nextY,
                positioning.verticalMin,
                positioning.verticalMax
            ),
        });
    };

    const handlePointerUp = (
        event: ThreeEvent<PointerEvent>
    ) => {
        if (!isDragging.current) return;

        event.stopPropagation();

        isDragging.current = false;

        setIsDragging(false);

        try {
            if (
                event.target instanceof Element &&
                event.target.hasPointerCapture(event.pointerId)
            ) {
                event.target.releasePointerCapture(event.pointerId);
            }
        } catch {
            // Ignore unsupported pointer capture.
        }
    };

    const fontUrl =
        FONT_OPTIONS.find(
            (font) => font.value === element.fontFamily
        )?.url ?? undefined;

    return (
        <group position={[positionX, positionY, 0.001]}>
            {/* Invisible drag and selection hitbox */}

            <mesh
                position={[0, 0, 0.02]}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
            >
                <planeGeometry
                    args={[
                        Math.max(elementSize * 1.5, 0.2),
                        Math.max(elementSize * 1.5, 0.2),
                    ]}
                />

                <meshBasicMaterial
                    transparent
                    opacity={0}
                    depthWrite={false}
                    side={THREE.DoubleSide}
                />
            </mesh>

            {/* Actual element */}

            <group
                rotation={[
                    0,
                    0,
                    THREE.MathUtils.degToRad(element.rotation),
                ]}
            >
                {element.type === "text" ? (
                    <Text
                        font={fontUrl}
                        fontSize={elementSize}
                        color={element.color}
                        anchorX="center"
                        anchorY="middle"
                        textAlign="center"
                        maxWidth={areaWidth * 0.85}
                        outlineWidth={selected ? 0.003 : 0}
                        outlineColor="#2563eb"
                        depthOffset={-1}
                    >
                        {element.text}

                        {/* Make text visible from both sides */}
                        <meshBasicMaterial
                            side={THREE.DoubleSide}
                            transparent={false}
                            depthTest={false}
                            toneMapped={false}
                        />
                    </Text>
                ) : (
                    <ImageElement
                        element={element}
                        areaHeight={areaHeight}
                    />
                )}
            </group>

            {/* Selection indicator */}

            {selected && (
                <mesh position={[0, 0, 0.025]}>
                    <ringGeometry
                        args={[
                            elementSize * 0.65,
                            elementSize * 0.7,
                            48,
                        ]}
                    />

                    <meshBasicMaterial
                        color="#2563eb"
                        side={THREE.DoubleSide}
                        depthTest={false}
                    />
                </mesh>
            )}
        </group>
    );
}

/* =========================================================
   BODY DESIGN SURFACE
========================================================= */

interface DesignSurfaceProps {
    design: AreaDesign;
    areaWidth: number;
    areaHeight: number;
    positioning: PositioningConfig;
    faceGroupRef: RefObject<THREE.Group | null>;
    selectedElementId: string | null;
    onSelectElement: (id: string) => void;
    onUpdateElement: (
        id: string,
        changes: Partial<DesignElement>
    ) => void;
    setIsDragging: (value: boolean) => void;
}

function DesignSurface({
    design,
    areaWidth,
    areaHeight,
    positioning,
    faceGroupRef,
    selectedElementId,
    onSelectElement,
    onUpdateElement,
    setIsDragging,
}: DesignSurfaceProps) {
    return (
        <group>
            {design.elements.map((element) => (
                <DraggableElement
                    key={element.id}
                    element={element}
                    areaWidth={areaWidth}
                    areaHeight={areaHeight}
                    positioning={positioning}
                    faceGroupRef={faceGroupRef}
                    selected={selectedElementId === element.id}
                    onSelect={() => onSelectElement(element.id)}
                    onUpdate={onUpdateElement}
                    setIsDragging={setIsDragging}
                />
            ))}
        </group>
    );
}

/* =========================================================
   BODY MESH DETECTION
========================================================= */

function findBodyBounds(
    clonedScene: THREE.Group,
    originalBounds: THREE.Box3
): THREE.Box3 {
    const modelSize = new THREE.Vector3();
    originalBounds.getSize(modelSize);

    const modelHeight = Math.max(modelSize.y, 0.0001);
    const modelBottom = originalBounds.min.y;

    const candidates: {
        mesh: THREE.Mesh;
        bounds: THREE.Box3;
        width: number;
        height: number;
        depth: number;
        score: number;
        centerRatio: number;
        heightRatio: number;
        topRatio: number;
        name: string;
    }[] = [];

    const baseNamePattern =
        /base|stand|pedestal|foot|bottom|support|platform|plinth/i;

    const bodyNamePattern =
        /body|medal|trophy|cup|main|front|shell|head|prism|product/i;

    clonedScene.traverse((object) => {
        if (!(object instanceof THREE.Mesh)) {
            return;
        }

        if (!object.visible) {
            return;
        }

        const meshBounds = new THREE.Box3().setFromObject(object);

        if (meshBounds.isEmpty()) {
            return;
        }

        const size = new THREE.Vector3();
        const center = new THREE.Vector3();

        meshBounds.getSize(size);
        meshBounds.getCenter(center);

        const width = size.z;
        const height = size.y;
        const depth = size.x;

        if (
            width <= 0.0001 ||
            height <= 0.0001 ||
            depth <= 0.0001
        ) {
            return;
        }

        const heightRatio = height / modelHeight;

        const centerRatio = THREE.MathUtils.clamp(
            (center.y - modelBottom) / modelHeight,
            0,
            1
        );

        const topRatio = THREE.MathUtils.clamp(
            (meshBounds.max.y - modelBottom) / modelHeight,
            0,
            1
        );

        const projectedArea = width * height;

        const meshName = object.name || "";

        const isBaseLike = baseNamePattern.test(meshName);
        const isBodyLike = bodyNamePattern.test(meshName);

        const heightWeight = 0.35 + heightRatio * 2;
        const verticalWeight = 0.35 + centerRatio;
        const topWeight = 0.5 + topRatio;

        let score =
            projectedArea *
            heightWeight *
            verticalWeight *
            topWeight;

        if (isBodyLike) {
            score *= 1.5;
        }

        if (isBaseLike) {
            score *= 0.12;
        }

        candidates.push({
            mesh: object,
            bounds: meshBounds.clone(),
            width,
            height,
            depth,
            score,
            centerRatio,
            heightRatio,
            topRatio,
            name: meshName,
        });
    });

    if (candidates.length === 0) {
        console.warn(
            "Product customizer: no separate body mesh found. Using complete model bounds."
        );

        return originalBounds.clone();
    }

    const bodyCandidates = candidates.filter((candidate) => {
        const isBaseLike = baseNamePattern.test(candidate.name);

        return (
            !isBaseLike &&
            candidate.topRatio > 0.35 &&
            candidate.heightRatio > 0.12
        );
    });

    const availableCandidates =
        bodyCandidates.length > 0
            ? bodyCandidates
            : candidates;

    availableCandidates.sort(
        (a, b) => b.score - a.score
    );

    const selectedBody = availableCandidates[0];

    console.log("Product body mesh analysis:", {
        selectedBody: selectedBody.name,

        bodyBounds: {
            min: selectedBody.bounds.min.toArray(),
            max: selectedBody.bounds.max.toArray(),
        },

        bodyDimensions: {
            width: selectedBody.width,
            height: selectedBody.height,
            depth: selectedBody.depth,
        },

        candidates: candidates.map((candidate) => ({
            name: candidate.name,
            width: candidate.width,
            height: candidate.height,
            depth: candidate.depth,
            centerRatio: candidate.centerRatio,
            heightRatio: candidate.heightRatio,
            topRatio: candidate.topRatio,
            score: candidate.score,
        })),
    });

    return selectedBody.bounds.clone();
}

/* =========================================================
   PRODUCT MODEL
========================================================= */

interface ProductModelProps {
    modelUrl: string;
    frontDirection: FrontDirection;
    body: AreaDesign;
    positioning: PositioningConfig;
    selectedElementId: string | null;
    onSelectElement: (id: string) => void;
    onUpdateElement: (
        id: string,
        changes: Partial<DesignElement>
    ) => void;
    setIsDragging: (value: boolean) => void;
}

function ProductModel({
    modelUrl,
    frontDirection,
    body,
    positioning,
    selectedElementId,
    onSelectElement,
    onUpdateElement,
    setIsDragging,
}: ProductModelProps) {
    const { scene } = useGLTF(modelUrl);

    const faceGroupRef = useRef<THREE.Group>(null);

    const modelData = useMemo(() => {
        const clonedScene = scene.clone(true);

        clonedScene.updateMatrixWorld(true);

        const originalBounds = new THREE.Box3().setFromObject(
            clonedScene
        );

        const center = new THREE.Vector3();

        originalBounds.getCenter(center);

        const bodyBounds = findBodyBounds(
            clonedScene,
            originalBounds
        );

        return {
            clonedScene,
            originalBounds,
            center,
            bodyBounds,
        };
    }, [scene]);

    const face = useMemo(
        () =>
            getFaceTransform(
                frontDirection,
                modelData.bodyBounds
            ),
        [frontDirection, modelData]
    );

    const centeredFacePosition: [
        number,
        number,
        number
    ] = [
        face.position[0] - modelData.center.x,
        face.position[1] - modelData.center.y,
        face.position[2] - modelData.center.z,
    ];

    const bodyWidth = Math.max(
        face.width * BODY_SURFACE_PADDING,
        0.001
    );

    const bodyHeight = Math.max(
        face.height * BODY_SURFACE_PADDING,
        0.001
    );

    return (
        <group
            position={[
                -modelData.center.x,
                -modelData.center.y,
                -modelData.center.z,
            ]}
        >
            <primitive object={modelData.clonedScene} />

            <group
                ref={faceGroupRef}
                position={centeredFacePosition}
                rotation={face.rotation}
            >
                <DesignSurface
                    design={body}
                    areaWidth={bodyWidth}
                    areaHeight={bodyHeight}
                    positioning={positioning}
                    faceGroupRef={faceGroupRef}
                    selectedElementId={selectedElementId}
                    onSelectElement={onSelectElement}
                    onUpdateElement={onUpdateElement}
                    setIsDragging={setIsDragging}
                />
            </group>
        </group>
    );
}

/* =========================================================
   MAIN PRODUCT CUSTOMIZER
========================================================= */

export default function ProductCustomizer({
    product,
    onSave,
}: ProductCustomizerProps) {
    const [frontDirection, setFrontDirection] =
        useState<FrontDirection>("+X");

    const [body, setBody] = useState<AreaDesign>(
        createEmptyArea()
    );

    const [selectedElementId, setSelectedElementId] =
        useState<string | null>(null);

    const [isDragging, setIsDragging] = useState(false);

    const [backgroundPreset, setBackgroundPreset] =
        useState<BackgroundPreset>("studio");

    const [isSaving, setIsSaving] = useState(false);
    const saveLockRef = useRef(false);

    const captureSnapshotRef = useRef<(() => Promise<Blob | null>) | null>(
        null
    );

    /*
     * Detect the selected product's award type.
     * The resulting configuration is used throughout
     * dragging, sliders, and automatic placement.
     */

    const awardType = useMemo(
        () => detectAwardType(product),
        [product]
    );

    const positioning = POSITIONING_CONFIGS[awardType];

    const modelUrl = useMemo(
        () => getModelUrl(product.product_glb),
        [product.product_glb]
    );

    const selectedBackground =
        BACKGROUND_OPTIONS.find(
            (option) => option.value === backgroundPreset
        ) ?? BACKGROUND_OPTIONS[1];

    const selectedElement =
        body.elements.find(
            (element) => element.id === selectedElementId
        ) ?? null;

    const [prevProductId, setPrevProductId] = useState(product.id);
    if (prevProductId !== product.id) {
        setPrevProductId(product.id);
        setFrontDirection("+X");
        setBody(createEmptyArea());
        setSelectedElementId(null);
        setBackgroundPreset("studio");
    }

    useEffect(() => {
        document.body.style.cursor = isDragging ? "grabbing" : "auto";
        return () => {
            document.body.style.cursor = "auto";
        };
    }, [isDragging]);

    /* =====================================================
       ELEMENT OPERATIONS
    ===================================================== */

    const addElement = (
        type: "text" | "image"
    ) => {
        const newElement = createEmptyElement(
            type,
            positioning
        );

        setBody((previous) => ({
            ...previous,
            elements: [
                ...previous.elements,
                newElement,
            ],
        }));

        setSelectedElementId(newElement.id);
    };

    const updateElement = (
        id: string,
        changes: Partial<DesignElement>
    ) => {
        setBody((previous) => ({
            ...previous,
            elements: previous.elements.map((element) =>
                element.id === id
                    ? { ...element, ...changes }
                    : element
            ),
        }));
    };

    const updateSelectedElement = (
        changes: Partial<DesignElement>
    ) => {
        if (!selectedElementId) return;

        updateElement(selectedElementId, changes);
    };

    const deleteElement = () => {
        if (!selectedElementId) return;

        setBody((previous) => ({
            ...previous,
            elements: previous.elements.filter(
                (element) => element.id !== selectedElementId
            ),
        }));

        setSelectedElementId(null);
    };

    const duplicateSelectedElement = () => {
        if (!selectedElement) return;
        const copy: DesignElement = {
            ...selectedElement,
            id: createDuplicateElementId(selectedElement.type),
            x: THREE.MathUtils.clamp(
                selectedElement.x + 0.06,
                -positioning.horizontalLimit,
                positioning.horizontalLimit
            ),
            y: THREE.MathUtils.clamp(
                selectedElement.y - 0.06,
                positioning.verticalMin,
                positioning.verticalMax
            ),
        };
        setBody((previous) => ({
            ...previous,
            elements: [...previous.elements, copy],
        }));
        setSelectedElementId(copy.id);
    };

    const clearAllElements = () => {
        setBody(createEmptyArea());
        setSelectedElementId(null);
    };

    /* =====================================================
       IMAGE UPLOAD
    ===================================================== */

    const handleImageUpload = (
        event: ChangeEvent<HTMLInputElement>
    ) => {
        const file = event.target.files?.[0];

        if (!file) return;

        const allowedTypes = [
            "image/png",
            "image/jpeg",
            "image/webp",
        ];

        if (!allowedTypes.includes(file.type)) {
            alert("Please upload a PNG, JPG, or WEBP image.");
            event.target.value = "";
            return;
        }

        const reader = new FileReader();

        reader.onload = () => {
            const imageData = reader.result;

            if (typeof imageData !== "string") return;

            const newElement = createEmptyElement(
                "image",
                positioning
            );

            newElement.image = imageData;

            setBody((previous) => ({
                ...previous,
                elements: [
                    ...previous.elements,
                    newElement,
                ],
            }));

            setSelectedElementId(newElement.id);
        };

        reader.readAsDataURL(file);

        event.target.value = "";
    };

    /* =====================================================
       SAVE CUSTOMIZATION
    ===================================================== */

    const handleSave = async () => {
        if (saveLockRef.current || isSaving) return;
        saveLockRef.current = true;
        setIsSaving(true);
        try {
            const customization: ProductCustomization = {
                product_id: product.id,
                front_direction: frontDirection,
                background_color: selectedBackground.color,
                body,
            };

            const previewBlob = captureSnapshotRef.current
                ? await captureSnapshotRef.current()
                : null;

            await onSave?.(customization, previewBlob);
        } finally {
            saveLockRef.current = false;
            setIsSaving(false);
        }
    };

    /* =====================================================
       RENDER
    ===================================================== */

    return (
        <div className="mt-4 rounded-2xl border border-[#E6E0D4] bg-[#FAF9F6] p-3 shadow-sm sm:p-5 lg:p-6 xl:mt-0 xl:ml-6">
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_390px] lg:items-start">

                {/* LEFT: 3D PREVIEW STUDIO */}

                <div className="min-w-0 lg:sticky lg:top-6">
                    <div className="overflow-hidden rounded-2xl border border-[#E5DEC9] bg-white shadow-[0_16px_45px_rgba(23,23,23,0.06)]">

                        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#EFEAE0] bg-[#171717] px-5 py-4 text-white">
                            <div>
                                <div className="flex items-center gap-2">
                                    <span className="h-2 w-2 rounded-full bg-[#D4AF37]" />
                                    <h2 className="text-sm font-semibold uppercase tracking-[0.16em] text-[#E6C77E]">
                                        3D Customization Studio
                                    </h2>
                                </div>

                                <p className="mt-1 text-xs text-white/65">
                                    Drag elements across the award surface. Click Release to orbit freely.
                                </p>
                            </div>

                            <div className="flex flex-wrap items-center gap-4">

                                {/* BACKGROUND */}

                                <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-1.5">
                                    <span className="text-[11px] font-semibold uppercase tracking-wider text-white/70">
                                        Backdrop
                                    </span>

                                    <div className="flex items-center gap-1.5">
                                        {BACKGROUND_OPTIONS.map((option) => (
                                            <Button
                                                key={option.value}
                                                type="button"
                                                title={option.label}
                                                aria-label={`${option.label} background`}
                                                onClick={() =>
                                                    setBackgroundPreset(option.value)
                                                }
                                                className={`flex h-6 w-6 items-center justify-center rounded-full border transition ${
                                                    backgroundPreset === option.value
                                                        ? "border-[#D4AF37] ring-2 ring-[#D4AF37]/40 scale-110"
                                                        : "border-white/25 hover:border-white/60"
                                                }`}
                                            >
                                                <span
                                                    className="h-4 w-4 rounded-full border border-black/15"
                                                    style={{
                                                        backgroundColor: option.color,
                                                    }}
                                                />
                                            </Button>
                                        ))}
                                    </div>

                                    <span className="hidden text-[11px] font-medium text-[#E6C77E] sm:inline">
                                        {selectedBackground.label}
                                    </span>
                                </div>

                                {/* FRONT DIRECTION */}

                                <div className="flex items-center gap-2">
                                    <span className="text-[11px] font-semibold uppercase tracking-wider text-white/70">
                                        Face
                                    </span>

                                    <select
                                        id="front-direction"
                                        value={frontDirection}
                                        onChange={(event) => {
                                            setFrontDirection(
                                                event.target.value as FrontDirection
                                            );

                                            setSelectedElementId(null);
                                        }}
                                        className="rounded-lg border border-white/20 bg-[#23221F] px-2.5 py-1.5 text-xs font-semibold text-[#E6C77E] outline-none focus:border-[#D4AF37]"
                                    >
                                        {FRONT_DIRECTIONS.map((direction) => (
                                            <option
                                                key={direction.value}
                                                value={direction.value}
                                            >
                                                {direction.label}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            </div>
                        </div>

                        {/* CANVAS */}

                        <div className="relative h-[380px] w-full sm:h-[480px] lg:h-[600px]">
                            {modelUrl ? (
                                <Canvas
                                    gl={{ preserveDrawingBuffer: true }}
                                    camera={{
                                        position: [7.5, 0, 0],
                                        fov: 45,
                                        near: 0.01,
                                        far: 1000,
                                    }}
                                >
                                    <CanvasSnapshotBridge
                                        captureRef={captureSnapshotRef}
                                    />
                                    <color
                                        attach="background"
                                        args={[selectedBackground.color]}
                                    />

                                    <ambientLight intensity={1.2} />

                                    <directionalLight
                                        position={[4, 5, 5]}
                                        intensity={2}
                                    />

                                    <directionalLight
                                        position={[-4, 2, -5]}
                                        intensity={1}
                                    />

                                    <Suspense fallback={null}>
                                        <CameraFrontController
                                            direction={frontDirection}
                                        />

                                        <ProductModel
                                            modelUrl={modelUrl}
                                            frontDirection={frontDirection}
                                            body={body}
                                            positioning={positioning}
                                            selectedElementId={selectedElementId}
                                            onSelectElement={(id) => {
                                                setSelectedElementId(id);
                                            }}
                                            onUpdateElement={updateElement}
                                            setIsDragging={setIsDragging}
                                        />

                                        <Environment preset="studio" />
                                    </Suspense>

                                    <OrbitControls
                                        enabled={!isDragging}
                                        enableDamping
                                        dampingFactor={0.08}
                                        target={[0, 0, 0]}
                                    />
                                </Canvas>
                            ) : (
                                <div className="flex h-full flex-col items-center justify-center bg-gray-50 px-6 text-center">
                                    <p className="text-sm font-semibold text-gray-800">
                                        No 3D model available
                                    </p>

                                    <p className="mt-1 text-xs text-gray-500">
                                        This product does not have a GLB model assigned.
                                    </p>
                                </div>
                            )}
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EFEAE0] bg-[#FAF8F3] px-5 py-3">
                            <span className="text-xs font-medium text-[#6F6A61]">
                                Scroll to zoom &middot; Drag canvas to rotate &middot; Click element to edit
                            </span>

                            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E5DEC9] bg-white px-3 py-1 text-xs font-semibold text-[#171717]">
                                <span className="h-1.5 w-1.5 rounded-full bg-[#D4AF37]" />
                                {body.elements.length} design element{body.elements.length === 1 ? "" : "s"}
                            </span>
                        </div>
                    </div>
                </div>

                {/* RIGHT: CUSTOMIZATION PANEL */}

                <div className="min-w-0 space-y-4">

                    <div className="rounded-2xl border border-[#E5DEC9] bg-white p-4 shadow-sm">
                        <div className="flex items-center justify-between gap-3">
                            <div>
                                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#A8843D]">
                                    Bespoke Editor
                                </p>
                                <h2 className="mt-0.5 text-lg font-bold tracking-tight text-[#171717]">
                                    {product.product_name}
                                </h2>
                            </div>

                            <span className="rounded-full border border-[#D4AF37]/40 bg-[#FAF6EC] px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#987537]">
                                {awardType}
                            </span>
                        </div>

                        <p className="mt-1.5 text-xs text-[#6F6A61]">
                            Add custom engraving text in exact pixel sizes or upload high-resolution artwork.
                        </p>
                    </div>

                    {/* ADD ELEMENTS */}

                    <div className="rounded-2xl border border-[#E5DEC9] bg-white p-4 shadow-sm">
                        <div className="flex items-center justify-between">
                            <div>
                                <h3 className="text-sm font-bold text-[#171717]">
                                    Add Design Elements
                                </h3>
                                <p className="mt-0.5 text-xs text-[#6F6A61]">
                                    Place text or logo artwork onto the award body.
                                </p>
                            </div>
                        </div>

                        <div className="mt-3.5 grid grid-cols-2 gap-2.5">
                            <Button
                                type="button"
                                onClick={() => addElement("text")}
                                className="flex items-center justify-center gap-2 rounded-xl border border-[#171717] bg-[#171717] px-3 py-2.5 text-xs font-semibold uppercase tracking-wider text-[#E6C77E] transition hover:bg-[#2B2923]"
                            >
                                <span className="font-serif text-base leading-none">T</span>
                                Add Text
                            </Button>

                            <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#C6A15B] bg-[#FAF6EC] px-3 py-2.5 text-xs font-semibold uppercase tracking-wider text-[#8B6A29] transition hover:bg-[#F3E9D2]">
                                <span className="text-base leading-none">+</span>
                                Add Image

                                <input
                                    type="file"
                                    accept="image/png,image/jpeg,image/webp"
                                    onChange={handleImageUpload}
                                    className="hidden"
                                />
                            </label>
                        </div>
                    </div>

                    {/* ELEMENT LIST */}

                    <div className="rounded-2xl border border-[#E5DEC9] bg-white p-4 shadow-sm">
                        <div className="mb-3 flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <h3 className="text-sm font-bold text-[#171717]">
                                    Design Layers
                                </h3>
                                <span className="rounded-full bg-[#F5F1E7] px-2.5 py-0.5 text-xs font-bold text-[#987537]">
                                    {body.elements.length}
                                </span>
                            </div>

                            {body.elements.length > 0 && (
                                <Button
                                    type="button"
                                    onClick={clearAllElements}
                                    className="text-[11px] font-semibold text-red-600 hover:underline"
                                >
                                    Clear All
                                </Button>
                            )}
                        </div>

                        {body.elements.length === 0 ? (
                            <div className="rounded-xl border border-dashed border-[#D8D1C2] bg-[#FAF9F6] px-4 py-6 text-center">
                                <p className="text-sm font-semibold text-[#171717]">
                                    Canvas is ready
                                </p>

                                <p className="mt-1 text-xs text-[#6F6A61]">
                                    Click &ldquo;Add Text&rdquo; or &ldquo;Add Image&rdquo; above to begin.
                                </p>
                            </div>
                        ) : (
                            <div className="max-h-48 space-y-2 overflow-y-auto pr-1">
                                {body.elements.map((element, index) => (
                                    <Button
                                        type="button"
                                        key={element.id}
                                        onClick={() =>
                                            setSelectedElementId(element.id)
                                        }
                                        className={`flex w-full items-center justify-between rounded-xl border p-3 text-left transition ${
                                            selectedElementId === element.id
                                                ? "border-[#D4AF37] bg-[#FAF6EC] shadow-sm"
                                                : "border-[#ECE8DF] bg-white hover:border-[#C6A15B]/60"
                                        }`}
                                    >
                                        <span className="min-w-0">
                                            <span className="block truncate text-xs font-bold text-[#171717]">
                                                {element.type === "text"
                                                    ? `Text ${index + 1}: ${element.text || "Untitled"}`
                                                    : `Image ${index + 1}`}
                                            </span>

                                            <span className="mt-0.5 block text-[11px] text-[#6F6A61]">
                                                {element.type === "text"
                                                    ? `${Math.round(element.size * TEXT_PX_SCALE)} px · ${element.fontFamily}`
                                                    : `Scale ${Math.round(element.size * 100)}%`}
                                            </span>
                                        </span>

                                        <span
                                            className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                                                selectedElementId === element.id
                                                    ? "bg-[#171717] text-[#E6C77E]"
                                                    : "bg-[#F5F1E7] text-[#8B6A29]"
                                            }`}
                                        >
                                            {selectedElementId === element.id
                                                ? "Active"
                                                : "Edit"}
                                        </span>
                                    </Button>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* ELEMENT SETTINGS */}

                    {selectedElement && (
                        <div className="rounded-2xl border border-[#D4AF37]/60 bg-white p-4 shadow-sm">
                            <div className="mb-4 flex items-center justify-between border-b border-[#F1EDE4] pb-3">
                                <div>
                                    <h3 className="text-sm font-bold text-[#171717]">
                                        Element Properties
                                    </h3>

                                    <p className="mt-0.5 text-xs text-[#6F6A61]">
                                        Fine-tune typography, scale, and placement.
                                    </p>
                                </div>

                                <Button
                                    type="button"
                                    onClick={() => setSelectedElementId(null)}
                                    className="rounded-lg border border-[#E5DEC9] px-2.5 py-1 text-xs font-semibold text-[#8B6A29] hover:bg-[#FAF6EC]"
                                >
                                    Release
                                </Button>
                            </div>

                            <div className="space-y-4">

                                {/* TEXT SETTINGS */}

                                {selectedElement.type === "text" && (
                                    <>
                                        <div>
                                            <label className="mb-1.5 block text-xs font-semibold text-gray-700">
                                                Text Content
                                            </label>

                                            <textarea
                                                value={selectedElement.text}
                                                onChange={(event) =>
                                                    updateSelectedElement({
                                                        text: event.target.value,
                                                    })
                                                }
                                                rows={3}
                                                className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm text-gray-900 outline-none focus:border-[#D4AF37]"
                                                placeholder="Enter your engraving text"
                                            />
                                        </div>

                                        <div>
                                            <label className="mb-1.5 block text-xs font-semibold text-gray-700">
                                                Text Color
                                            </label>

                                            <div className="flex flex-wrap items-center gap-2">
                                                <input
                                                    type="color"
                                                    value={selectedElement.color}
                                                    onChange={(event) =>
                                                        updateSelectedElement({
                                                            color: event.target.value,
                                                        })
                                                    }
                                                    className="h-9 w-11 cursor-pointer rounded-lg border border-gray-300 bg-white p-1"
                                                />

                                                {LUXURY_TEXT_COLORS.map((swatch) => (
                                                    <Button
                                                        key={swatch.value}
                                                        type="button"
                                                        title={swatch.label}
                                                        onClick={() =>
                                                            updateSelectedElement({
                                                                color: swatch.value,
                                                            })
                                                        }
                                                        className={`h-7 w-7 rounded-full border transition ${
                                                            selectedElement.color.toLowerCase() ===
                                                            swatch.value.toLowerCase()
                                                                ? "border-[#171717] ring-2 ring-[#D4AF37]"
                                                                : "border-gray-300 hover:scale-110"
                                                        }`}
                                                        style={{
                                                            backgroundColor:
                                                                swatch.value,
                                                        }}
                                                    />
                                                ))}
                                            </div>
                                        </div>

                                        <div>
                                            <label className="mb-1.5 block text-xs font-semibold text-gray-700">
                                                Font Style
                                            </label>

                                            <select
                                                value={selectedElement.fontFamily}
                                                onChange={(event) =>
                                                    updateSelectedElement({
                                                        fontFamily: event.target.value,
                                                    })
                                                }
                                                className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-800 outline-none focus:border-[#D4AF37]"
                                            >
                                                {FONT_OPTIONS.map((font) => (
                                                    <option
                                                        key={font.value}
                                                        value={font.value}
                                                    >
                                                        {font.label}
                                                    </option>
                                                ))}
                                            </select>
                                        </div>
                                    </>
                                )}

                                {/* SIZE (PX FOR TEXT, LARGER SCALE FOR IMAGE) */}

                                <div className="border-t border-[#F1EDE4] pt-4">
                                    {selectedElement.type === "text" ? (
                                        <div>
                                            <div className="mb-2 flex items-center justify-between gap-2">
                                                <label className="text-xs font-semibold text-gray-700">
                                                    Text Size (px)
                                                </label>

                                                <div className="flex items-center gap-1">
                                                    <input
                                                        type="number"
                                                        min={12}
                                                        max={150}
                                                        value={Math.round(
                                                            selectedElement.size *
                                                                TEXT_PX_SCALE
                                                        )}
                                                        onChange={(event) => {
                                                            const px = Number(
                                                                event.target.value
                                                            );
                                                            if (
                                                                Number.isNaN(px)
                                                            )
                                                                return;
                                                            const clampedPx =
                                                                THREE.MathUtils.clamp(
                                                                    px,
                                                                    12,
                                                                    150
                                                                );
                                                            updateSelectedElement(
                                                                {
                                                                    size:
                                                                        clampedPx /
                                                                        TEXT_PX_SCALE,
                                                                }
                                                            );
                                                        }}
                                                        className="w-16 rounded-lg border border-gray-300 px-2 py-1 text-right text-xs font-semibold text-gray-900 outline-none focus:border-[#D4AF37]"
                                                    />
                                                    <span className="text-xs font-semibold text-gray-500">
                                                        px
                                                    </span>
                                                </div>
                                            </div>

                                            <input
                                                type="range"
                                                min={12}
                                                max={150}
                                                step={1}
                                                value={Math.round(
                                                    selectedElement.size *
                                                        TEXT_PX_SCALE
                                                )}
                                                onChange={(event) =>
                                                    updateSelectedElement({
                                                        size:
                                                            Number(
                                                                event.target
                                                                    .value
                                                            ) / TEXT_PX_SCALE,
                                                    })
                                                }
                                                className="w-full accent-[#171717]"
                                            />
                                        </div>
                                    ) : (
                                        <div>
                                            <div className="mb-2 flex justify-between">
                                                <label className="text-xs font-semibold text-gray-700">
                                                    Image Size
                                                </label>

                                                <span className="text-xs font-bold text-[#987537]">
                                                    {Math.round(
                                                        selectedElement.size *
                                                            100
                                                    )}
                                                    %
                                                </span>
                                            </div>

                                            <input
                                                type="range"
                                                min={MIN_ELEMENT_SIZE}
                                                max={MAX_IMAGE_SIZE}
                                                step={0.01}
                                                value={selectedElement.size}
                                                onChange={(event) =>
                                                    updateSelectedElement({
                                                        size: Number(
                                                            event.target.value
                                                        ),
                                                    })
                                                }
                                                className="w-full accent-[#171717]"
                                            />
                                        </div>
                                    )}

                                    {/* ROTATION */}

                                    <div className="mt-4">
                                        <div className="mb-2 flex justify-between">
                                            <label className="text-xs font-semibold text-gray-700">
                                                Rotation
                                            </label>

                                            <span className="text-xs font-medium text-gray-700">
                                                {selectedElement.rotation}°
                                            </span>
                                        </div>

                                        <input
                                            type="range"
                                            min="-180"
                                            max="180"
                                            step="1"
                                            value={selectedElement.rotation}
                                            onChange={(event) =>
                                                updateSelectedElement({
                                                    rotation: Number(event.target.value),
                                                })
                                            }
                                            className="w-full accent-[#171717]"
                                        />
                                    </div>
                                </div>

                                {/* POSITION & QUICK ALIGN */}

                                <div className="border-t border-[#F1EDE4] pt-4">
                                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                                        <h4 className="text-xs font-bold text-[#171717]">
                                            Position &amp; Alignment
                                        </h4>

                                        <div className="flex gap-1.5">
                                            <Button
                                                type="button"
                                                onClick={() =>
                                                    updateSelectedElement({
                                                        x: 0,
                                                    })
                                                }
                                                className="rounded-md border border-[#E5DEC9] bg-[#FAF9F6] px-2 py-1 text-[10px] font-semibold text-[#171717] hover:border-[#D4AF37]"
                                            >
                                                Center H
                                            </Button>
                                            <Button
                                                type="button"
                                                onClick={() =>
                                                    updateSelectedElement({
                                                        y: positioning.defaultY,
                                                    })
                                                }
                                                className="rounded-md border border-[#E5DEC9] bg-[#FAF9F6] px-2 py-1 text-[10px] font-semibold text-[#171717] hover:border-[#D4AF37]"
                                            >
                                                Center V
                                            </Button>
                                            <Button
                                                type="button"
                                                onClick={() =>
                                                    updateSelectedElement({
                                                        rotation: 0,
                                                    })
                                                }
                                                className="rounded-md border border-[#E5DEC9] bg-[#FAF9F6] px-2 py-1 text-[10px] font-semibold text-[#171717] hover:border-[#D4AF37]"
                                            >
                                                0°
                                            </Button>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-2 gap-3">
                                        <div>
                                            <label className="mb-2 block text-xs text-gray-700">
                                                Horizontal
                                            </label>

                                            <input
                                                type="range"
                                                min={-positioning.horizontalLimit}
                                                max={positioning.horizontalLimit}
                                                step="0.01"
                                                value={selectedElement.x}
                                                onChange={(event) =>
                                                    updateSelectedElement({
                                                        x: Number(event.target.value),
                                                    })
                                                }
                                                className="w-full accent-[#171717]"
                                            />

                                            <p className="mt-1 text-xs text-gray-500">
                                                {selectedElement.x.toFixed(2)}
                                            </p>
                                        </div>

                                        <div>
                                            <label className="mb-2 block text-xs text-gray-700">
                                                Vertical
                                            </label>

                                            <input
                                                type="range"
                                                min={positioning.verticalMin}
                                                max={positioning.verticalMax}
                                                step="0.01"
                                                value={THREE.MathUtils.clamp(
                                                    selectedElement.y,
                                                    positioning.verticalMin,
                                                    positioning.verticalMax
                                                )}
                                                onChange={(event) =>
                                                    updateSelectedElement({
                                                        y: Number(event.target.value),
                                                    })
                                                }
                                                className="w-full accent-[#171717]"
                                            />

                                            <p className="mt-1 text-xs text-gray-500">
                                                {selectedElement.y.toFixed(2)}
                                            </p>
                                        </div>
                                    </div>
                                </div>

                                {/* DUPLICATE & DELETE */}

                                <div className="grid grid-cols-2 gap-2.5 pt-1">
                                    <Button
                                        type="button"
                                        onClick={duplicateSelectedElement}
                                        className="rounded-xl border border-[#E5DEC9] bg-[#FAF9F6] px-3 py-2.5 text-xs font-semibold text-[#171717] transition hover:border-[#D4AF37]"
                                    >
                                        Duplicate
                                    </Button>
                                    <Button
                                        type="button"
                                        onClick={deleteElement}
                                        className="rounded-xl border border-red-200 bg-white px-3 py-2.5 text-xs font-semibold text-red-600 transition hover:bg-red-50"
                                    >
                                        Delete
                                    </Button>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* SAVE */}

                    <Button
                        type="button"
                        disabled={isSaving}
                        onClick={() => void handleSave()}
                        className="w-full rounded-xl bg-gradient-to-r from-[#C6A15B] to-[#E6C77E] px-5 py-4 text-sm font-bold tracking-wide text-[#171717] shadow-[0_8px_24px_rgba(198,161,91,0.22)] transition hover:from-[#D4AF37] hover:to-[#F0D58F] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        {isSaving ? "Saving Customization..." : "Save Customization"}
                    </Button>

                    <p className="text-center text-xs leading-relaxed text-[#6F6A61]">
                        Your 3D design snapshot and specifications will be saved directly to your order history.
                    </p>
                </div>
            </div>
        </div>
    );
}
