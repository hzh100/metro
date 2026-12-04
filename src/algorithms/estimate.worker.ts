import { estimateCommute, type EstimateInput } from './estimateCommute'

self.onmessage = ({ data }: MessageEvent<EstimateInput>) => {
  self.postMessage(estimateCommute(data))
}
