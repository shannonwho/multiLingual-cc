import dotenv from 'dotenv';

dotenv.config();

export interface InworldConfig {
  apiKey: string;
  workspaceId: string;
  scenes: {
    mandarin: string;
    french: string;
  };
}

const inworldConfig: InworldConfig = {
  apiKey: process.env.INWORLD_API_KEY || '',
  workspaceId: process.env.INWORLD_WORKSPACE_ID || '',
  scenes: {
    mandarin: process.env.INWORLD_SCENE_MANDARIN || '',
    french: process.env.INWORLD_SCENE_FRENCH || '',
  },
};

// Validate configuration
export function validateInworldConfig(): void {
  if (!inworldConfig.apiKey) {
    throw new Error('INWORLD_API_KEY is not set in environment variables');
  }
  if (!inworldConfig.workspaceId) {
    throw new Error('INWORLD_WORKSPACE_ID is not set in environment variables');
  }
  if (!inworldConfig.scenes.mandarin) {
    console.warn('INWORLD_SCENE_MANDARIN is not set - Mandarin support will be limited');
  }
  if (!inworldConfig.scenes.french) {
    console.warn('INWORLD_SCENE_FRENCH is not set - French support will be limited');
  }
}

export default inworldConfig;
