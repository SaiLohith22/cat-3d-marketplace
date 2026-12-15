import { Box, Flex, Image, Link, SimpleGrid, Stack, Text } from "@chakra-ui/react";
import { Link as RouterLink } from "react-router-dom";

export default function Footer() {
  return (
    <Box as="footer" bg="black" color="ink.300" borderTop="4px solid" borderColor="cat.500" mt={16}>
      <SimpleGrid maxW="1280px" mx="auto" px={{ base: 4, md: 5 }} py={10} columns={{ base: 1, md: 3 }} spacing={8}>
        <Stack spacing={3}>
          <Flex bg="white" borderRadius="md" h="40px" px={2} align="center" w="fit-content">
            <Image src="/brand/cat-logo.png" alt="CAT" h="32px" />
          </Flex>
          <Text fontSize="sm" maxW="320px">
            One marketplace for 3D printed construction: designs from architects, printing from contractors, mixes from suppliers.
          </Text>
        </Stack>
        <Stack spacing={2} fontSize="sm">
          <Text color="white" fontWeight="700" textTransform="uppercase" letterSpacing="0.08em">Marketplace</Text>
          <Link as={RouterLink} to="/designs">Browse designs</Link>
          <Link as={RouterLink} to="/providers">Builders & suppliers</Link>
          <Link as={RouterLink} to="/register">Sell your designs</Link>
        </Stack>
        <Stack spacing={2} fontSize="xs">
          <Text color="white" fontWeight="700" textTransform="uppercase" letterSpacing="0.08em" fontSize="sm">About</Text>
          <Text>
            Student project from a Caterpillar-sponsored university program (Bradley University × Georgia Tech). Not an
            official Caterpillar product. Demo checkout: no payments are taken.
          </Text>
          <Text>"CAT", "Caterpillar" and their logos are trademarks of Caterpillar Inc.</Text>
        </Stack>
      </SimpleGrid>
    </Box>
  );
}
