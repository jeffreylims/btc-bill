import { useParams } from 'react-router-dom';

import ChainBillPage from '@client/src/pages/ChainBill/ChainBillPage';

const EthBillPage = () => {
  const { address = '' } = useParams();
  return <ChainBillPage chain="eth" address={address} />;
};

export default EthBillPage;
