import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

interface ModelDepthOptions {
  width: number;
  height: number;
  azimuth: number;
  elevation: number;
  framing: number;
}

interface ModelDepthResult {
  depthImageUrl: string;
  previewImageUrl: string;
}

const normalizeAssetKey = (value: string) => value.replace(/^\.\//, '').split('/').pop() ?? value;

const disposeMaterial = (material: THREE.Material | THREE.Material[]) => {
  const list = Array.isArray(material) ? material : [material];
  for (const item of list) {
    for (const value of Object.values(item)) {
      if (value && value instanceof THREE.Texture) {
        value.dispose();
      }
    }
    item.dispose();
  }
};

const disposeScene = (scene: THREE.Object3D) => {
  scene.traverse((child: THREE.Object3D) => {
    const mesh = child as THREE.Mesh;
    if (mesh.geometry instanceof THREE.BufferGeometry) {
      mesh.geometry.dispose();
    }
    if (mesh.material) {
      disposeMaterial(mesh.material);
    }
  });
};

const fitCameraToObject = (
  root: THREE.Object3D,
  camera: THREE.PerspectiveCamera,
  framing: number,
  azimuth: number,
  elevation: number,
) => {
  const box = new THREE.Box3().setFromObject(root);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const radius = Math.max(size.x, size.y, size.z) * 0.5 || 1;
  const verticalFov = THREE.MathUtils.degToRad(camera.fov);
  const distance = (radius * framing) / Math.tan(verticalFov / 2);
  const azimuthRad = THREE.MathUtils.degToRad(azimuth);
  const elevationRad = THREE.MathUtils.degToRad(elevation);

  camera.position.set(
    center.x + Math.cos(azimuthRad) * Math.cos(elevationRad) * distance,
    center.y + Math.sin(elevationRad) * distance,
    center.z + Math.sin(azimuthRad) * Math.cos(elevationRad) * distance,
  );
  camera.near = Math.max(distance / 100, 0.01);
  camera.far = distance * 10 + radius * 4;
  camera.lookAt(center);
  camera.updateProjectionMatrix();

  return { center, radius };
};

const createObjectUrlMap = (files: File[]) => {
  const map = new Map<string, string>();
  for (const file of files) {
    map.set(file.name, URL.createObjectURL(file));
  }
  return map;
};

export const renderDepthFromModelBundle = async (
  files: File[],
  mainFile: File,
  options: ModelDepthOptions,
): Promise<ModelDepthResult> => {
  const urlMap = createObjectUrlMap(files);
  const manager = new THREE.LoadingManager();
  manager.setURLModifier((url: string) => {
    const key = normalizeAssetKey(decodeURI(url));
    return urlMap.get(key) ?? url;
  });

  const loader = new GLTFLoader(manager);
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, preserveDrawingBuffer: true });
  renderer.setSize(options.width, options.height, false);
  renderer.setPixelRatio(1);
  renderer.setClearColor('#f7f2e7');

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, options.width / options.height, 0.1, 1000);
  const ambient = new THREE.AmbientLight(0xffffff, 1.8);
  const keyLight = new THREE.DirectionalLight(0xffffff, 2.3);
  keyLight.position.set(2, 3, 4);
  const rimLight = new THREE.DirectionalLight(0xf0d7ab, 1.2);
  rimLight.position.set(-3, 1.5, -2);
  scene.add(ambient, keyLight, rimLight);

  let loadedScene: THREE.Object3D | undefined;

  try {
    const gltf = await loader.loadAsync(urlMap.get(mainFile.name) ?? URL.createObjectURL(mainFile));
    loadedScene = gltf.scene;
    loadedScene.updateMatrixWorld(true);
    scene.add(loadedScene);
    fitCameraToObject(loadedScene, camera, options.framing, options.azimuth, options.elevation);

    renderer.render(scene, camera);
    const previewImageUrl = renderer.domElement.toDataURL('image/png');

    const originalBackground = scene.background;
    const originalOverride = scene.overrideMaterial;
    scene.background = new THREE.Color('#ffffff');
    scene.overrideMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.BasicDepthPacking });
    renderer.render(scene, camera);
    const depthImageUrl = renderer.domElement.toDataURL('image/png');
    scene.overrideMaterial = originalOverride;
    scene.background = originalBackground;

    return {
      depthImageUrl,
      previewImageUrl,
    };
  } finally {
    if (loadedScene) {
      disposeScene(loadedScene);
    }
    renderer.dispose();
    for (const url of urlMap.values()) {
      URL.revokeObjectURL(url);
    }
  }
};